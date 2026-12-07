import { useEffect, useState } from 'react';
import { MessageCircle, Users, ExternalLink } from 'lucide-react';
import { nexusGet } from '../../lib/api-client';

type Community = {
  ok?: boolean;
  configured?: boolean;
  guild?: { name: string; members: number | null; online: number | null };
  channels?: number;
  invites?: Array<{ code: string; source: string; uses: number }>;
  visitors?: { total: number; con_correo: number; ultima: string | null } | null;
};

/**
 * Estado de la comunidad en el portal de Hermes.
 *
 * Sólo muestra: quién está, por dónde llegó y los enlaces por fuente.
 * No publica ni modera desde aquí.
 */
export function CommunityCard() {
  const [data, setData] = useState<Community | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    nexusGet<Community>('/api/v1/tma/nexus/community')
      .then((payload) => {
        if (alive) setData(payload);
      })
      .catch((err: Error) => {
        if (alive) setError(err.message);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (error) {
    return (
      <div className="rounded-xl border border-white/10 p-4">
        <p className="text-sm text-white/60">Comunidad no disponible</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-xl border border-white/10 p-4">
        <p className="text-sm text-white/40">Cargando comunidad…</p>
      </div>
    );
  }

  if (!data.configured) {
    return (
      <div className="rounded-xl border border-white/10 p-4">
        <p className="text-sm text-white/60">Discord no configurado</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-white/10 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <MessageCircle className="w-4 h-4 text-[#C5A059]" />
        <span className="text-xs uppercase tracking-widest text-[#C5A059]">Comunidad</span>
      </div>

      {data.guild ? (
        <div className="flex items-center gap-2 text-sm text-white/80">
          <Users className="w-3.5 h-3.5 text-white/40" />
          <span className="font-medium">{data.guild.name}</span>
          <span className="text-white/40">
            {data.guild.members ?? '—'} miembros
            {typeof data.guild.online === 'number' ? ` · ${data.guild.online} en línea` : ''}
          </span>
        </div>
      ) : null}

      {data.visitors ? (
        <p className="text-xs text-white/50">
          Credenciales de visitante: <span className="text-white/80">{data.visitors.total}</span>
          {data.visitors.con_correo ? ` · ${data.visitors.con_correo} con correo` : ''}
        </p>
      ) : null}

      {data.invites?.length ? (
        <ul className="space-y-1">
          {data.invites.map((invite) => (
            <li key={invite.code} className="flex items-center justify-between text-xs">
              <span className="text-white/50">{invite.source}</span>
              <span className="flex items-center gap-2">
                <span className="text-white/40">{invite.uses} usos</span>
                <a
                  href={`https://discord.gg/${invite.code}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#C5A059] inline-flex items-center gap-1"
                >
                  discord.gg/{invite.code.slice(0, 6)}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-white/40">Sin invitaciones registradas</p>
      )}
    </div>
  );
}
