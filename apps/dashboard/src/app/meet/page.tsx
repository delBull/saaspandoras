import { Metadata } from "next";
import jwt from "jsonwebtoken";
import { db } from "@saasfly/db-core";
import { meetings } from "@saasfly/db-core";
import { eq } from "@saasfly/db-core";
import { SovereignMeetClient } from "@/components/meet/SovereignMeetClient";
import { getNexusAuth } from "@/lib/nexus/server-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
    title: "Sovereign Meet | Pandora's",
    description: "Espacio soberano de colaboración.",
};

type JoinClaims = {
    meetingId?: unknown;
    collaboratorId?: unknown;
    orgId?: unknown;
    name?: unknown;
    email?: unknown;
};

/**
 * `/meet?ref=<join token>` (agenda/TMA) y `/meet/[meetingId]` (enlaces personales).
 *
 * El `ref` de la URL es un pase corto (15 min). Al abrir la sala se verifica y se
 * emite un ref de sala de 6 h para que las acciones del host, la presencia y la
 * minuta sigan funcionando durante toda la reunión. Si el pase de la URL ya
 * expiró pero la firma es válida, se renueva solo cuando la sesión Nexus
 * autenticada es el host de esa reunión: así "salir y volver a entrar" desde la
 * agenda no termina en "token expirado".
 */
async function resolveRoomRef(ref: string): Promise<string | null> {
    const secret = process.env.MEET_JOIN_SECRET;
    if (!secret) return null;

    let claims: JoinClaims | null = null;
    let fresh = false;
    try {
        claims = jwt.verify(ref, secret, { algorithms: ["HS256"] }) as JoinClaims;
        fresh = true;
    } catch {
        try {
            claims = jwt.verify(ref, secret, {
                algorithms: ["HS256"],
                ignoreExpiration: true,
            }) as JoinClaims;
        } catch {
            return null;
        }
    }

    if (
        !claims ||
        typeof claims.meetingId !== "string" ||
        typeof claims.orgId !== "string" ||
        claims.collaboratorId === undefined
    ) {
        return null;
    }

    let collaboratorId = String(claims.collaboratorId);
    let orgId = claims.orgId;
    let name = typeof claims.name === "string" ? claims.name : undefined;
    let email = typeof claims.email === "string" ? claims.email : undefined;

    if (!fresh) {
        const auth = await getNexusAuth("NEXUS");
        if (!auth.isAuthenticated || !auth.collaboratorId) return null;

        const [meeting] = await db
            .select({
                hostCollaboratorId: meetings.hostCollaboratorId,
                canonicalOrgId: meetings.canonicalOrgId,
            })
            .from(meetings)
            .where(eq(meetings.id, claims.meetingId))
            .limit(1);

        if (!meeting || String(meeting.hostCollaboratorId) !== String(auth.collaboratorId)) {
            return null;
        }

        collaboratorId = String(auth.collaboratorId);
        orgId = meeting.canonicalOrgId ?? orgId;
        name = auth.name ?? name;
        email = auth.email ?? email;
    }

    return jwt.sign(
        {
            meetingId: claims.meetingId,
            collaboratorId,
            orgId,
            ...(name ? { name } : {}),
            ...(email ? { email } : {}),
        },
        secret,
        { algorithm: "HS256", expiresIn: "6h" }
    );
}

export default async function MeetRefPage({
    searchParams,
}: {
    searchParams: Promise<{ ref?: string; lobby?: string }>;
}) {
    const { ref, lobby } = await searchParams;

    if (!ref) {
        return <InvalidLink />;
    }

    const roomRef = await resolveRoomRef(ref);
    if (!roomRef) {
        return <InvalidLink />;
    }

    return (
        <main className="w-full h-screen bg-black overflow-hidden">
            <SovereignMeetClient joinRef={roomRef} previewLobby={lobby === "1"} />
        </main>
    );
}

function InvalidLink() {
    return (
        <main className="w-full h-screen bg-black flex flex-col items-center justify-center text-white">
            <h1 className="text-lg font-bold tracking-widest uppercase mb-2">Enlace Inválido</h1>
            <p className="text-zinc-500 text-sm text-center">
                Este enlace de reunión no es válido o ha caducado.
            </p>
        </main>
    );
}
