import React, { Suspense } from 'react';
import { ExperienceClient } from './ExperienceClient';
import { Loader2 } from 'lucide-react';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: "Prueba de Pandora's (Hermes + Growth · 72 h) | Pandora's Growth OS",
  description:
    "Prueba de 72 horas de Pandora's: tenant real y aislado con acceso a Hermes (agentes, conocimiento y aprobaciones) y Growth (CRM, captura, estrategia, contenido y correo).",
};

export default function HermesExperiencePage() {
  return (
    <Suspense
      fallback={
        <div className="fixed inset-0 overflow-hidden bg-[#07070B] flex items-center justify-center text-white">
          <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
            <Loader2 className="w-4 h-4 animate-spin text-purple-400" />
            <span>Cargando prueba de Pandora&apos;s...</span>
          </div>
        </div>
      }
    >
      <ExperienceClient />
    </Suspense>
  );
}
