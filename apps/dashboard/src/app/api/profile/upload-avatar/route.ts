import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { put } from '@vercel/blob';
import { getAuth } from '@saasfly/auth-sdk';
import { db } from '@saasfly/db';
import { users, nexusCollaborators } from '@saasfly/db/schema';
import { eq, sql } from "@saasfly/db-core";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB max
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export async function POST(request: NextRequest) {
  try {
    console.log('Avatar upload request received');

    // Require verified JWT session for write operation (fallback to header for TMA or collaborator token)
    const auth = await getAuth();
    const sessionAddress = auth.isVerified && auth.session && 'address' in auth.session && typeof auth.session.address === 'string'
      ? auth.session.address
      : null;
    let walletAddress: string | null = sessionAddress;
    let collaboratorUserId: string | null = null;
    let resolvedCollaboratorId: number | null = null;
    let resolvedEmail: string | null = null;
    
    // Fallback a headers sólo en desarrollo local; en producción la sesión JWT es obligatoria.
    const requestHeaders = await headers();
    if (!walletAddress && process.env.NODE_ENV !== 'production') {
      const headerWallet = requestHeaders.get('x-thirdweb-address') ??
        requestHeaders.get('x-wallet-address') ??
        requestHeaders.get('x-user-address');
      if (headerWallet) walletAddress = headerWallet.toLowerCase();
    }

    const headerEmail = requestHeaders.get('x-operator-email');
    if (headerEmail) {
      resolvedEmail = headerEmail.toLowerCase().trim();
    }

    // Nexus Session & Token context check
    const { getNexusAuthContext } = await import('@saasfly/shared');
    const nexusAuth = await getNexusAuthContext(requestHeaders);
    if (nexusAuth.isAuthenticated) {
      if (nexusAuth.wallet && !walletAddress) {
        walletAddress = nexusAuth.wallet.toLowerCase();
      }
      if (nexusAuth.collaboratorId && !resolvedCollaboratorId) {
        resolvedCollaboratorId = nexusAuth.collaboratorId;
      }
      if (nexusAuth.email && !resolvedEmail) {
        resolvedEmail = nexusAuth.email.toLowerCase().trim();
      }
    }

    // Check if called from Nexus TMA via session or collaborator token
    const collaboratorIdHeader = requestHeaders.get('x-collaborator-id');
    const cookieHeader = requestHeaders.get('cookie') ?? '';
    const tmaMatch = cookieHeader.match(/nexus_tma_session=([^;]+)/);
    
    if (!resolvedCollaboratorId) {
      resolvedCollaboratorId = collaboratorIdHeader ? parseInt(collaboratorIdHeader, 10) : null;
    }
    if (!resolvedCollaboratorId && tmaMatch?.[1]) {
      try {
        const parsed = JSON.parse(decodeURIComponent(tmaMatch[1])) as { actorId?: string };
        if (parsed.actorId) resolvedCollaboratorId = parseInt(parsed.actorId, 10);
      } catch {
        // ignore
      }
    }

    // Resolve user by email if provided
    if (resolvedEmail && !collaboratorUserId) {
      const [userByEmail] = await db
        .select({ id: users.id, walletAddress: users.walletAddress })
        .from(users)
        .where(sql`LOWER(${users.email}) = LOWER(${resolvedEmail})`)
        .limit(1);
      if (userByEmail) {
        collaboratorUserId = userByEmail.id;
        if (!walletAddress && userByEmail.walletAddress) {
          walletAddress = userByEmail.walletAddress;
        }
      }
    }

    // Resolve user by wallet if present
    if (walletAddress && !collaboratorUserId) {
      const [userByWallet] = await db
        .select({ id: users.id, email: users.email })
        .from(users)
        .where(eq(users.walletAddress, walletAddress.toLowerCase()))
        .limit(1);
      if (userByWallet) {
        collaboratorUserId = userByWallet.id;
        if (!resolvedEmail && userByWallet.email) {
          resolvedEmail = userByWallet.email.toLowerCase();
        }
      }
    }

    if (resolvedCollaboratorId && !collaboratorUserId) {
      const [collab] = await db
        .select({ email: nexusCollaborators.email, telegramUserId: nexusCollaborators.telegramUserId })
        .from(nexusCollaborators)
        .where(eq(nexusCollaborators.id, resolvedCollaboratorId))
        .limit(1);

      if (collab?.email) {
        const collabEmail = collab.email.toLowerCase().trim();
        const [userByEmail] = await db
          .select({ id: users.id, walletAddress: users.walletAddress })
          .from(users)
          .where(sql`LOWER(${users.email}) = LOWER(${collabEmail})`)
          .limit(1);
        if (userByEmail) {
          collaboratorUserId = userByEmail.id;
          if (!walletAddress && userByEmail.walletAddress) {
            walletAddress = userByEmail.walletAddress;
          }
        } else {
          // If user doesn't exist yet, insert a placeholder in users
          try {
            const newId = `user_${Date.now()}`;
            const [newUser] = await db
              .insert(users)
              .values({
                id: newId,
                email: collabEmail,
                name: collabEmail.split('@')[0],
                status: 'ACTIVE',
                role: 'operator',
              })
              .returning({ id: users.id });
            if (newUser) collaboratorUserId = newUser.id;
          } catch {
            // ignore
          }
        }
      }
    }

    // If still no collaboratorUserId but we have resolvedEmail (e.g. Marco logged into Nexus), auto-provision user record
    if (!collaboratorUserId && resolvedEmail) {
      try {
        const newId = `user_${Date.now()}`;
        const [newUser] = await db
          .insert(users)
          .values({
            id: newId,
            email: resolvedEmail,
            name: resolvedEmail.split('@')[0],
            walletAddress: walletAddress ?? null,
            status: 'ACTIVE',
            role: 'operator',
          })
          .returning({ id: users.id });
        if (newUser) collaboratorUserId = newUser.id;
      } catch {
        // ignore
      }
    }
    
    if (!walletAddress && !collaboratorUserId) {
      return NextResponse.json({ error: 'Identidad de usuario requerida' }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get('avatar') as File;

    console.log('File received:', file ? `size: ${file.size}, type: ${file.type}` : 'no file');

    if (!file) {
      return NextResponse.json(
        { error: 'No file uploaded' },
        { status: 400 }
      );
    }

    // Validate file type
    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: 'Invalid file type. Only JPEG, PNG, and WebP allowed' },
        { status: 400 }
      );
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'File too large. Max size: 5MB' },
        { status: 400 }
      );
    }

    // Process image with Sharp
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Generate unique filename with wallet address
    const safeWallet = typeof walletAddress === 'string' ? walletAddress : (collaboratorUserId ?? 'nexus');
    const walletShort = safeWallet.toLowerCase().slice(0, 8);
    const timestamp = Date.now();
    const baseName = `avatar_${walletShort}_${timestamp}`;

    /**
     * Proceso de imagen **tolerante**: `sharp` es un módulo nativo y en un
     * despliegue construido en otra plataforma (p. ej. prebuilt desde macOS hacia
     * linux) falta el binario. Importarlo arriba tumbaba la ruta entera con un
     * 500 en HTML antes de ejecutar el handler. Aquí se intenta y, si no está, se
     * sube la imagen original: el avatar funciona igual, sólo pesa más.
     */
    let processedBuffer = buffer;
    try {
      const sharp = (await import('sharp')).default;
      processedBuffer = await sharp(buffer)
        .resize(128, 128, {
          fit: 'contain', // Maintain aspect ratio
          background: { r: 255, g: 255, b: 255, alpha: 0 }, // Transparent background
          position: 'center', // Center the image
        })
        .webp({
          quality: 85, // Balanced quality and file size
          effort: 6, // More effort = smaller file
        })
        .toBuffer();
    } catch (sharpError: any) {
      console.warn('[upload-avatar] sharp no disponible, se sube el original:', sharpError?.message || sharpError);
    }

    const extension = processedBuffer === buffer ? ((file.type || 'image/png').split('/')[1] ?? 'png') : 'webp';
    const filename = `${baseName}.${extension}`;

    // Store image using Vercel Blob Storage
    console.log('Using Vercel Blob Storage for avatar upload');
    console.log('BLOB_READ_WRITE_TOKEN present:', !!process.env.BLOB_READ_WRITE_TOKEN);
    console.log('Environment:', process.env.NODE_ENV);

    let imageUrl: string;
    let finalProcessedSize: number;

    try {
      // Upload to Vercel Blob with explicit token
      const blob = await put(filename, processedBuffer, {
        access: 'public',
        contentType: processedBuffer === buffer ? (file.type || 'image/png') : 'image/webp',
        token: process.env.BLOB_READ_WRITE_TOKEN
      });

      imageUrl = blob.url;
      finalProcessedSize = processedBuffer.length;
      console.log('Blob storage upload successful:', imageUrl);
    } catch (blobError) {
      console.error('Blob storage error:', blobError);
      throw blobError;
    }

    // Update user profile in database
    const updateCondition = collaboratorUserId 
      ? eq(users.id, collaboratorUserId)
      : eq(users.walletAddress, walletAddress!.toLowerCase());

    const result = await db
      .update(users)
      .set({
        image: imageUrl
      })
      .where(updateCondition)
      .returning({ id: users.id, image: users.image });

    // Also update any other user records sharing the same email to guarantee consistency across login methods
    if (resolvedEmail) {
      db.update(users)
        .set({ image: imageUrl })
        .where(sql`LOWER(${users.email}) = LOWER(${resolvedEmail})`)
        .catch((e) => console.warn('[AvatarUpload] Notice syncing users by email:', e));
    }

    if (result.length === 0) {
      return NextResponse.json(
        { error: 'User not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      imageUrl,
      user: result[0],
      message: 'Avatar uploaded successfully',
      optimization: {
        originalSize: `${(buffer.length / 1024).toFixed(1)}KB`,
        processedSize: `${(finalProcessedSize / 1024).toFixed(1)}KB`,
        compressionRatio: `${((buffer.length / finalProcessedSize) * 100).toFixed(1)}%`
      }
    });

  } catch (error) {
    console.error('Error uploading avatar:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
