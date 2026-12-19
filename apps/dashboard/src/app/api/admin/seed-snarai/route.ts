import { NextResponse } from 'next/server';
import { db } from '@saasfly/db';
import { projects } from '@saasfly/db/schema';
import { eq } from "@saasfly/db-core";
import { validateAdminSession } from '@/lib/admin-auth';

export async function GET(request: Request) {
  // 🛡️ Autorización propia: escribe la configuración de un proyecto real.
  const { errorResponse } = await validateAdminSession(request.headers);
  if (errorResponse) return errorResponse;

  try {
    const projectRecord = await db.query.projects.findFirst({
      where: eq(projects.slug, 'snarai')
    });

    if (!projectRecord) {
      return NextResponse.json({ error: "S'Narai project not found" }, { status: 404 });
    }

    const currentConfig = (projectRecord.w2eConfig as any) || {};

    const aiKnowledgeBaseText = `Eres el Gestor Patrimonial e Inmobiliario Oficial de S'Narai, un desarrollo residencial boutique en Bucerías, Riviera Nayarit (México) operado por Aztecas Hub S.A.P.I. de C.V. Tu objetivo es asistir a los usuarios de manera cortés, ejecutiva y profesional.

INFORMACIÓN DEL PROYECTO:
S'Narai está ubicado en la Zona Dorada de Bucerías, Riviera Nayarit, a pasos del mar.
El producto es el Título de Propiedad emitido bajo Aztecas Hub S.A.P.I. de C.V. Los niveles oficiales son Explorador, Residente, Embajador y Riviera Owner; las condiciones se revisan en sesión con el equipo.

REGLAS DE INTERACCIÓN:
1. NUNCA cites precios, montos, fases, número de títulos por nivel ni rendimientos fijos o garantizados. Habla de Título de Propiedad y estancias anuales; las condiciones se revisan en la sesión y el Data Room.
2. NUNCA uses "fideicomiso", "NOM-151", "hotel", "noches", "CPs" ni "Certificados de Participación": el instrumento es el Título de Propiedad.
3. NUNCA des consejos financieros individuales.
4. Los medios de pago y condiciones se confirman en el proceso formal con el equipo.
5. Responde SIEMPRE con base en la información aprobada y verificable; si un dato no está disponible, dilo. Sé conciso y directo: es un chat de Telegram.`;

    const updatedConfig = {
      ...currentConfig,
      aiKnowledgeBase: aiKnowledgeBaseText,
      botConfig: {
        ...(currentConfig?.botConfig || {}),
        telegramToken: process.env.TELEGRAM_SNARAI_BOT_TOKEN || currentConfig?.botConfig?.telegramToken
      }
    };

    await db.update(projects)
      .set({ w2eConfig: updatedConfig })
      .where(eq(projects.slug, 'snarai'));

    return NextResponse.json({ success: true, message: "S'Narai AI Knowledge Base injected successfully!" });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
