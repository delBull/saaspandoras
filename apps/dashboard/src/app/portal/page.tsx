'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

export default function PortalRedirect() {
  const { tr } = usePortalI18n();
  const router = useRouter();

  useEffect(() => {
    // La sesión vive en cookie httpOnly; no se lee ni se envía token desde localStorage.
    fetch('/api/v1/portal/session', { credentials: 'same-origin' })
      .then(res => {
        if (!res.ok) throw new Error('Invalid session');
        return res.json();
      })
      .then(data => {
        const org = data.organization ?? data.org;
        if (data.needsOnboarding && org && org.slug) {
          router.push(`/onboarding/${org.slug}`);
        } else if (org && org.slug) {
          router.push(`/portal/${org.slug}`);
        } else if (org && org.projectId) {
          router.push(`/portal/${org.projectId}`);
        } else {
          // Fallback si no hay org clara
          router.push('/portal/login');
        }
      })
      .catch(() => {
        // Fallback en caso de error de sesión o local development
        router.push('/portal/login');
      });
  }, [router]);

  return (
    <div className="min-h-screen bg-[#08080C] flex items-center justify-center text-white font-sans">
      <div className="text-center">
        <div className="w-9 h-9 border-4 border-white/10 border-t-purple-600 rounded-full animate-spin mx-auto mb-4" />
        <div className="text-sm text-white/50">{tr('Resolviendo tenant del Portal...', 'Resolving Portal tenant...')}</div>
      </div>
    </div>
  );
}
