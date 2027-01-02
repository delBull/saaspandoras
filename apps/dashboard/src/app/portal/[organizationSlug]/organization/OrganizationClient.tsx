'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { Building2, ExternalLink, Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';
import type { OrganizationWorkspace } from '@/lib/portal/organizations';
import { saveOrganizationAction } from './actions';

const inputClass =
  'w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-emerald-400/40 focus:outline-none';
const labelClass = 'text-[10px] font-semibold uppercase tracking-wider text-zinc-500';

export function OrganizationClient({
  projectSlug,
  initialWorkspace,
  myOrganizations,
  canEdit,
}: {
  projectSlug: string;
  initialWorkspace: OrganizationWorkspace;
  myOrganizations: OrganizationWorkspace[];
  canEdit: boolean;
}) {
  const { tr } = usePortalI18n();
  const [workspace, setWorkspace] = useState(initialWorkspace);
  const [name, setName] = useState(initialWorkspace.name);
  const [slug, setSlug] = useState(initialWorkspace.slug);
  const [isPending, startTransition] = useTransition();

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canEdit || isPending) return;
    startTransition(async () => {
      const result = await saveOrganizationAction(projectSlug, { name, slug });
      if (!result.success) {
        toast.error(result.error || tr('No se pudo guardar la organización.', 'Could not save organization.'));
        return;
      }
      setWorkspace((prev) => ({ ...prev, name: result.org.name, slug: result.org.slug }));
      setName(result.org.name);
      setSlug(result.org.slug);
      toast.success(tr('Organización actualizada.', 'Organization updated.'));
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-5 min-w-0">
        <form onSubmit={handleSave} className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">{tr('Datos de la organización', 'Organization details')}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className={labelClass}>{tr('Nombre', 'Name')}</span>
              <input
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                disabled={!canEdit || isPending}
              />
            </label>
            <label className="block space-y-1.5">
              <span className={labelClass}>Slug</span>
              <input
                className={inputClass}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                maxLength={120}
                disabled={!canEdit || isPending}
              />
              <span className="block text-[11px] text-zinc-500">
                {tr(
                  'Identificador de la organización. No cambia los slugs de tus proyectos/tenants.',
                  'Organization identifier. It does not change your projects/tenants slugs.',
                )}
              </span>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!canEdit || isPending}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-emerald-400 px-4 py-2 text-sm font-bold text-zinc-950 transition hover:bg-emerald-300 disabled:opacity-50"
            >
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {tr('Guardar organización', 'Save organization')}
            </button>
            {!canEdit ? (
              <span className="text-xs text-amber-300">{tr('Tu rol sólo puede leer esta organización.', 'Your role can only read this organization.')}</span>
            ) : null}
          </div>
        </form>

        <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">{tr('Proyectos bajo esta organización', 'Projects under this organization')}</h2>
            <span className="rounded-full border border-white/10 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
              {workspace.projects.length}
            </span>
          </div>
          {workspace.projects.length === 0 ? (
            <p className="text-xs text-zinc-500">{tr('Aún no hay proyectos vinculados.', 'No linked projects yet.')}</p>
          ) : (
            <div className="space-y-2">
              {workspace.projects.map((project) => (
                <div key={project.projectId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/20 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-white">{project.title}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                      /{project.slug} · projectId {project.projectId} · {project.status}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={project.portalUrl}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-200 hover:bg-white/10"
                    >
                      Portal
                    </Link>
                    <Link
                      href={`${project.portalUrl}/agora`}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-200 hover:bg-white/10"
                    >
                      Perfil Agora
                    </Link>
                    <Link
                      href={project.marketplaceUrl}
                      target="_blank"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300 hover:bg-white/10"
                    >
                      Agora <ExternalLink className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">{tr('Miembros', 'Members')}</h2>
          {workspace.members.length === 0 ? (
            <p className="text-xs text-zinc-500">{tr('Sin miembros configurados.', 'No members configured.')}</p>
          ) : (
            <ul className="space-y-2">
              {workspace.members.map((member) => (
                <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-xs">
                  <span className="text-zinc-200">{member.email}</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    {member.role} · {member.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <section className="rounded-2xl border border-white/10 bg-gradient-to-br from-indigo-500/10 via-white/[0.02] to-transparent p-5 space-y-3">
          <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-indigo-300">
            <Building2 className="h-3.5 w-3.5" /> {tr('Mis organizaciones', 'My organizations')}
          </p>
          <div className="space-y-2">
            {(myOrganizations.length > 0 ? myOrganizations : [workspace]).map((org) => (
              <div key={org.id} className={`rounded-xl border p-3 ${org.id === workspace.id ? 'border-emerald-400/30 bg-emerald-400/5' : 'border-white/10 bg-black/20'}`}>
                <p className="text-sm font-semibold text-white">{org.name}</p>
                <p className="font-mono text-[10px] text-zinc-500">{org.slug}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {org.projects.map((project) => (
                    <Link
                      key={project.projectId}
                      href={`${project.portalUrl}/agora`}
                      className="rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] font-semibold text-zinc-300 hover:bg-white/10"
                    >
                      {project.title}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-500">
            {tr(
              'Un correo puede ser miembro de varias organizaciones; al entrar con magic link podrás elegir el tenant. Los proyectos no comparten UUID ni slug entre sí.',
              'One email can belong to several organizations; with magic link you can choose the tenant. Projects do not share UUIDs or slugs.',
            )}
          </p>
        </section>
      </aside>
    </div>
  );
}
