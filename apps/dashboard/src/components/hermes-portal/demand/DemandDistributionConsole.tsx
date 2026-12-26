'use client';

/**
 * 🏛️ HERMES DEMAND & DISTRIBUTION CONSOLE
 * apps/dashboard/src/components/hermes-portal/demand/DemandDistributionConsole.tsx
 *
 * "Turn your business knowledge into demand"
 *
 * Minimalist 4-Quadrant Architecture:
 * - A. Objective: Commercial goal selector
 * - B. Campaign: Recommended weekly campaign (CTA -> Hermes, CTA -> Agenda)
 * - C. Distribution: Channel checklist (Telegram, X, Newsletter, etc.)
 * - D. Results: Real business impact metrics (reach, clicks, chats, bookings)
 * + Closed-Loop Strategic Learning Card
 */

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Target,
  Send,
  CheckCircle2,
  Circle,
  BarChart3,
  TrendingUp,
  Radio,
  Calendar,
  MessageSquare,
  Users,
  Briefcase,
  Layers,
  ArrowUpRight,
  RefreshCw,
  AlertCircle,
  Zap,
  Eye,
  Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type {
  DemandObjective,
  ObjectiveMetadata,
  DemandCampaign,
  ChannelStatus,
  CampaignPerformanceMetrics,
  StrategicInsight,
  ContentPiece,
} from '@saasfly/hermes-core';
import { CampaignReviewDrawer } from './CampaignReviewDrawer';
import { DistributionChannelsDrawer } from './DistributionChannelsDrawer';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

interface DemandConsoleProps {
  organizationSlug: string;
}

export function DemandDistributionConsole({ organizationSlug }: DemandConsoleProps) {
  const { tr } = usePortalI18n();
  const [loading, setLoading] = useState(true);
  const [proposing, setProposing] = useState(false);
  const [approving, setApproving] = useState(false);
  const [reviewDrawerOpen, setReviewDrawerOpen] = useState(false);
  const [channelsDrawerOpen, setChannelsDrawerOpen] = useState(false);
  const [selectedObjective, setSelectedObjective] = useState<DemandObjective>('GENERATE_LEADS');

  const [objectives, setObjectives] = useState<ObjectiveMetadata[]>([]);
  const [campaign, setCampaign] = useState<DemandCampaign | null>(null);
  const [channels, setChannels] = useState<ChannelStatus[]>([]);
  const [performance, setPerformance] = useState<CampaignPerformanceMetrics | null>(null);
  const [insight, setInsight] = useState<StrategicInsight | null>(null);
  const [credits, setCredits] = useState<any | null>(null);
  const [reconciling, setReconciling] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Load state from API
  const loadDemandState = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/v1/hermes/demand', {
        headers: { 'Cache-Control': 'no-cache' },
      });
      const data = await res.json();
      if (data.ok) {
        setObjectives(data.objectives || []);
        setCampaign(data.activeCampaign || null);
        if (data.activeCampaign?.objective) {
          setSelectedObjective(data.activeCampaign.objective);
        }
        setChannels(data.channels || []);
        setPerformance(data.performance || null);
        setInsight(data.insight || null);
        setCredits(data.tenantCredits || null);
      }
    } catch (err) {
      console.error('Failed to load demand state:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleReconcile = async () => {
    try {
      setReconciling(true);
      const res = await fetch('/api/v1/hermes/reconcile/sweeper', { method: 'POST' });
      const data = await res.json();
      if (data.ok) {
        setFeedbackMessage({
          type: 'success',
          text: tr(`Barrido de reconciliación completado: ${data.cycle.reconciledCount} resuelto(s), ${data.cycle.unresolvedCount} pendiente(s).`, `Reconciliation sweep completed: ${data.cycle.reconciledCount} resolved, ${data.cycle.unresolvedCount} pending.`),
        });
        await loadDemandState();
      } else {
        setFeedbackMessage({ type: 'error', text: data.error || tr('Error al ejecutar reconciliador.', 'Error running reconciler.') });
      }
    } catch (err: any) {
      setFeedbackMessage({ type: 'error', text: err?.message || tr('Error de conexión con el reconciliador.', 'Connection error with the reconciler.') });
    } finally {
      setReconciling(false);
    }
  };

  useEffect(() => {
    loadDemandState();
  }, [organizationSlug]);

  // Handle Propose Campaign
  const handleSelectObjective = async (obj: DemandObjective) => {
    setSelectedObjective(obj);
    try {
      setProposing(true);
      setFeedbackMessage(null);
      const res = await fetch('/api/v1/hermes/demand/propose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ objective: obj }),
      });
      const data = await res.json();
      if (data.ok && data.campaign) {
        setCampaign(data.campaign);
        setFeedbackMessage({ type: 'success', text: tr(`Campaña para "${data.campaign.name}" formulada por Hermes.`, `Campaign for "${data.campaign.name}" formulated by Hermes.`) });
      } else {
        setFeedbackMessage({ type: 'error', text: data.message || tr('No se pudo generar la propuesta.', 'Could not generate the proposal.') });
      }
    } catch (err: any) {
      setFeedbackMessage({ type: 'error', text: err.message || tr('Error de red al formular campaña.', 'Network error while formulating the campaign.') });
    } finally {
      setProposing(false);
    }
  };

  // Handle Approve & Distribute
  const handleApprove = async () => {
    if (!campaign) return;
    try {
      setApproving(true);
      setFeedbackMessage(null);
      const idempotencyKey = `idem_${organizationSlug}_${campaign.id}_${Date.now()}`;
      const res = await fetch('/api/v1/hermes/demand/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          campaignId: campaign.id,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (data.ok && data.campaign) {
        setCampaign(data.campaign);
        setFeedbackMessage({
          type: 'success',
          text: tr(`Campaña aprobada. Despachada a Sofia / Media Co hacia ${data.dispatchedChannels.join(', ').toUpperCase()}.`, `Campaign approved. Dispatched to Sofia / Media Co toward ${data.dispatchedChannels.join(', ').toUpperCase()}.`),
        });
        loadDemandState();
      } else {
        setFeedbackMessage({ type: 'error', text: data.message || tr('Fallo durante el despacho de distribución.', 'Failure during distribution dispatch.') });
      }
    } catch (err: any) {
      setFeedbackMessage({ type: 'error', text: err.message || tr('Error al conectar con A2A Dispatcher.', 'Error connecting to A2A Dispatcher.') });
    } finally {
      setApproving(false);
    }
  };

  // Sync piece update from CampaignReviewDrawer
  const handlePieceUpdated = (updatedPiece: ContentPiece) => {
    if (!campaign) return;
    const newPieces = (campaign.pieces || []).map((p) =>
      p.id === updatedPiece.id ? updatedPiece : p
    );
    setCampaign({
      ...campaign,
      pieces: newPieces,
    });
  };

  const unreadyPiecesCount =
    campaign?.pieces?.filter((p) => p.status === 'GENERATING' || p.status === 'PENDING').length || 0;

  return (
    <div className="min-h-full bg-[#070709] text-white p-4 md:p-8 space-y-8 max-w-7xl mx-auto font-sans">
      {/* ── HEADER ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-800/80 pb-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <h1 className="text-2xl md:text-3xl font-light tracking-tight text-white">
              {tr('Demanda y Distribución', 'Demand & Distribution')}
            </h1>
          </div>
          <p className="text-sm md:text-base text-zinc-400 font-light ml-11">
            {tr('Convierte el conocimiento de tu negocio en demanda comercial', 'Turn your business knowledge into demand')}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {credits && (
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-xl bg-zinc-900/60 border border-zinc-800 text-xs font-mono text-zinc-300">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>GPU: </span>
              <strong className="text-white">
                ${credits.isSandboxEnabled ? (credits.sandboxBalanceUsd ?? 0).toFixed(2) : (credits.creditBalanceUsd ?? 0).toFixed(2)}
              </strong>
              {credits.isSandboxEnabled && (
                <Badge variant="outline" className="text-[9px] border-amber-500/30 text-amber-400 py-0 px-1 ml-0.5">{tr('SANDBOX', 'SANDBOX')}</Badge>
              )}
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => setChannelsDrawerOpen(true)}
            className="border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 text-xs rounded-xl"
          >
            <Radio className="w-3.5 h-3.5 mr-2 text-indigo-400" />
            {tr('Canales Soberanos', 'Sovereign Channels')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={loadDemandState}
            disabled={loading}
            className="border-zinc-800 bg-zinc-900/50 hover:bg-zinc-800 text-zinc-300 text-xs rounded-xl"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-2 ${loading ? 'animate-spin' : ''}`} />
            {tr('Actualizar', 'Refresh')}
          </Button>
        </div>
      </div>

      {/* FEEDBACK BANNER */}
      {feedbackMessage && (
        <div
          className={`p-4 rounded-xl text-sm flex items-center gap-3 border ${
            feedbackMessage.type === 'success'
              ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-950/30 border-rose-500/30 text-rose-300'
          }`}
        >
          {feedbackMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedbackMessage.text}</span>
        </div>
      )}

      {/* ── 4 CUADRANTES DE OPERACIÓN ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* ── CUADRANTE A: OBJECTIVE ── */}
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/60 backdrop-blur-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-purple-400" />
                <h2 className="text-base font-medium text-white tracking-tight">{tr('A. Objetivo', 'A. Objective')}</h2>
              </div>
              <span className="text-xs text-zinc-500 font-mono">{tr('¿Qué quieres conseguir?', 'What do you want to achieve?')}</span>
            </div>

            <p className="text-xs text-zinc-400 font-light mb-5">
              {tr('Selecciona el objetivo comercial prioritario para esta semana. Hermes estructurará la campaña y las llamadas a la acción en consecuencia.', 'Select the priority business objective for this week. Hermes will structure the campaign and calls to action accordingly.')}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {objectives.map((obj) => {
                const isSelected = selectedObjective === obj.id;
                return (
                  <button
                    key={obj.id}
                    onClick={() => handleSelectObjective(obj.id)}
                    disabled={proposing}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'border-purple-500 bg-purple-500/15 text-white shadow-lg shadow-purple-500/10'
                        : 'border-zinc-800/80 bg-zinc-900/40 text-zinc-400 hover:text-white hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium truncate">{obj.title}</span>
                      {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-purple-400 shrink-0" />}
                    </div>
                    <p className="text-[10px] text-zinc-500 line-clamp-2 leading-tight">
                      {obj.recommendedFocus}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-zinc-800/60 flex items-center justify-between text-xs text-zinc-500">
            <span>{tr('Objetivo activo:', 'Active objective:')} <strong className="text-purple-300">{objectives.find(o => o.id === selectedObjective)?.title || tr('Generar leads', 'Generate leads')}</strong></span>
            {proposing && <span className="text-purple-400 flex items-center gap-1 font-mono text-[11px]"><RefreshCw className="w-3 h-3 animate-spin" /> {tr('Formulando propuesta...', 'Formulating proposal...')}</span>}
          </div>
        </div>

        {/* ── CUADRANTE B: CAMPAIGN ── */}
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/60 backdrop-blur-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Radio className="w-4 h-4 text-indigo-400" />
                <h2 className="text-base font-medium text-white tracking-tight">{tr('B. Campaña', 'B. Campaign')}</h2>
              </div>
              {campaign?.status === 'RECONCILIATION_REQUIRED' ? (
                <div className="flex items-center gap-2">
                  <Badge className="bg-amber-500/15 text-amber-300 border-amber-500/30 text-[10px] font-mono animate-pulse">
                    {tr('RECONCILIACIÓN REQUERIDA', 'RECONCILIATION REQUIRED')}
                  </Badge>
                  <Button
                    size="sm"
                    onClick={handleReconcile}
                    disabled={reconciling}
                    className="h-6 px-2 text-[10px] rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-mono"
                  >
                    <RefreshCw className={`w-3 h-3 mr-1 ${reconciling ? 'animate-spin' : ''}`} />
                    {tr('Reconciliar', 'Reconcile')}
                  </Button>
                </div>
              ) : (
                <Badge
                  className={`text-[10px] font-mono uppercase px-2 py-0.5 ${
                    campaign?.status === 'COMPLETED'
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      : campaign?.status === 'DISPATCHING'
                      ? 'bg-blue-500/10 text-blue-400 border-blue-500/30 animate-pulse'
                      : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                  }`}
                >
                  {campaign?.status || 'PROPOSED'}
                </Badge>
              )}
            </div>

            <div className="p-4 rounded-xl bg-zinc-900/60 border border-zinc-800/80 mb-4">
              <h3 className="text-sm font-medium text-white mb-1">
                {campaign?.name || tr('Campaña recomendada: Educación + Captación', 'Recommended campaign: Education + Lead Capture')}
              </h3>
              <p className="text-xs text-zinc-400 font-light mb-3">
                {tr('Basada en tu base de conocimiento y perfil de prospectos.', 'Based on your knowledge base and prospect profile.')}
              </p>

              <div className="grid grid-cols-2 gap-3 text-xs mb-3">
                <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800/50">
                  <span className="text-[10px] text-zinc-500 uppercase block font-mono">{tr('Volumen', 'Volume')}</span>
                  <strong className="text-white text-sm">{campaign?.piecesCount || 5} {tr('piezas', 'pieces')}</strong> {tr('esta semana', 'this week')}
                </div>
                <div className="p-2.5 rounded-lg bg-zinc-950/60 border border-zinc-800/50">
                  <span className="text-[10px] text-zinc-500 uppercase block font-mono">{tr('Canales', 'Channels')}</span>
                  <strong className="text-white text-sm">{campaign?.channelsCount || 3} {tr('canales', 'channels')}</strong> {tr('activos', 'active')}
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-zinc-400 pt-2 border-t border-zinc-800/60">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">{tr('CTA Primario:', 'Primary CTA:')}</span>
                  <span className="text-purple-300 font-mono text-[11px]">{campaign?.primaryCta || tr('CTA → Agente Hermes', 'CTA → Hermes Agent')}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-500">{tr('CTA Secundario:', 'Secondary CTA:')}</span>
                  <span className="text-indigo-300 font-mono text-[11px]">{campaign?.secondaryCta || tr('CTA → Agenda Soberana', 'CTA → Sovereign Calendar')}</span>
                </div>
              </div>
            </div>

            {/* ── EXPANDABLE CONTENT PREVIEW SNIPPET LIST ── */}
            {campaign?.pieces && campaign.pieces.length > 0 && (
              <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-3.5 space-y-3 mb-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-white">
                    <Eye className="w-3.5 h-3.5 text-purple-400" />
                    <span>{tr('VISTA PREVIA DE CONTENIDO', 'CONTENT PREVIEW')}</span>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500">
                    {campaign.pieces.filter((p) => p.status === 'APPROVED' || p.status === 'PUBLISHED').length} / {campaign.pieces.length} {tr('aprobadas', 'approved')}
                  </span>
                </div>

                <div className="space-y-2">
                  {campaign.pieces.slice(0, 4).map((piece, idx) => (
                    <div
                      key={piece.id}
                      onClick={() => setReviewDrawerOpen(true)}
                      className="flex items-center justify-between p-2 rounded-lg bg-zinc-950/60 border border-zinc-800/60 hover:border-zinc-700 cursor-pointer transition-colors text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 h-5 rounded flex items-center justify-center bg-zinc-800 text-[10px] font-mono text-zinc-400 shrink-0">
                          {piece.asset?.type === 'video' ? '▶' : piece.asset?.type === 'text' ? 'T' : 'IMG'}
                        </span>
                        <div className="truncate">
                          <span className="text-zinc-300 font-medium truncate block text-[11px]">
                            {piece.title}
                          </span>
                          <span className="text-[10px] text-zinc-500 font-mono uppercase">
                            {piece.channel} · {piece.format}
                          </span>
                        </div>
                      </div>

                      <Badge
                        variant="outline"
                        className={`text-[9px] font-mono shrink-0 ml-2 ${
                          piece.status === 'APPROVED' || piece.status === 'PUBLISHED'
                            ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10'
                            : piece.status === 'GENERATING'
                            ? 'border-blue-500/30 text-blue-400 animate-pulse'
                            : 'border-zinc-800 text-zinc-400'
                        }`}
                      >
                        {piece.status}
                      </Badge>
                    </div>
                  ))}
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setReviewDrawerOpen(true)}
                  className="w-full text-xs h-7 rounded-lg border-purple-500/30 bg-purple-500/10 text-purple-300 hover:bg-purple-500/20"
                >
                  <Eye className="w-3.5 h-3.5 mr-1.5" /> {tr('Revisar todas', 'Review all')} ({campaign.piecesCount || campaign.pieces.length})
                </Button>
              </div>
            )}

            {/* GATING NOTICE IF CONTENT IS STILL BEING GENERATED */}
            {unreadyPiecesCount > 0 && (
              <div className="p-2.5 rounded-xl bg-blue-950/30 border border-blue-500/30 text-blue-300 text-xs flex items-center gap-2 mb-3">
                <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0 text-blue-400" />
                <span>{tr(`Tu campaña está casi lista. Sofia aún está generando ${unreadyPiecesCount} pieza(s).`, `Your campaign is almost ready. ${unreadyPiecesCount} piece(s) still being generated by Sofia.`)}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleSelectObjective(selectedObjective)}
                disabled={approving || proposing}
                className="border-zinc-800 bg-zinc-900/50 text-zinc-400 hover:text-white text-xs rounded-xl"
              >
                {tr('Regenerar', 'Regenerate')}
              </Button>

              {campaign?.pieces && campaign.pieces.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setReviewDrawerOpen(true)}
                  className="border-purple-500/30 bg-purple-500/10 text-purple-300 hover:bg-purple-500/20 text-xs rounded-xl"
                >
                  <Eye className="w-3.5 h-3.5 mr-1" />
                  {tr('Revisar', 'Review')}
                </Button>
              )}
            </div>

            <Button
              size="sm"
              onClick={handleApprove}
              disabled={
                approving ||
                campaign?.status === 'COMPLETED' ||
                campaign?.status === 'DISPATCHING' ||
                unreadyPiecesCount > 0
              }
              className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-medium px-5 rounded-xl transition-all shadow-lg shadow-purple-600/20 disabled:opacity-40"
            >
              {approving ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 mr-2 animate-spin" />
                  {tr('Despachando A2A...', 'Dispatching A2A...')}
                </>
              ) : campaign?.status === 'COMPLETED' ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 mr-2 text-emerald-300" />
                  {tr('Distribuida Exitosamente', 'Distributed Successfully')}
                </>
              ) : unreadyPiecesCount > 0 ? (
                <>
                  <Clock className="w-3.5 h-3.5 mr-2" />
                  {tr('Generando piezas...', 'Generating pieces...')}
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5 mr-2" />
                  {tr('Aprobar y Distribuir', 'Approve and Distribute')}
                </>
              )}
            </Button>
          </div>
        </div>

        {/* ── CUADRANTE C: DISTRIBUTION ── */}
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/60 backdrop-blur-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-400" />
                <h2 className="text-base font-medium text-white tracking-tight">{tr('C. Distribución', 'C. Distribution')}</h2>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setChannelsDrawerOpen(true)}
                className="h-7 text-[11px] border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 text-zinc-300 rounded-lg"
              >
                <Radio className="w-3 h-3 mr-1.5 text-indigo-400" />
                {tr('Gestionar Canales', 'Manage Channels')}
              </Button>
            </div>

            <p className="text-xs text-zinc-400 font-light mb-4">
              {tr('Intersección dinámica de canales conectados y autorizados por Media Co.', 'Dynamic intersection of channels connected and authorized by Media Co.')}
            </p>

            <div className="space-y-2.5 mb-6">
              {channels.map((ch) => (
                <div
                  key={ch.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/40 border border-zinc-800/70"
                >
                  <div className="flex items-center gap-3">
                    {ch.isAvailable ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <Circle className="w-4 h-4 text-zinc-600" />
                    )}
                    <div>
                      <span className="text-xs font-medium text-white block">{ch.name}</span>
                      <span className="text-[10px] text-zinc-500">
                        {ch.isAvailable
                          ? tr('Conectado · Listo para despacho', 'Connected · Ready to dispatch')
                          : ch.connected
                            ? tr('Conectado · falta permiso de publicación', 'Connected · missing publishing permission')
                            : tr('No conectado en Ajustes', 'Not connected in Settings')}
                      </span>
                    </div>
                  </div>

                  <Badge
                    variant="outline"
                    className={`text-[10px] font-mono ${
                      ch.isAvailable
                        ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/5'
                        : 'border-zinc-800 text-zinc-600 bg-zinc-900/20'
                    }`}
                  >
                    {ch.isAvailable ? tr('ACTIVO', 'ACTIVE') : tr('INACTIVO', 'INACTIVE')}
                  </Badge>
                </div>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-900/30 border border-zinc-800/60 flex items-center justify-between text-xs text-zinc-400">
            <span><strong>{campaign?.piecesCount || 5}</strong> {tr('piezas', 'pieces')}</span>
            <span className="text-zinc-600">·</span>
            <span><strong>{channels.filter(c => c.isAvailable).length}</strong> {tr('canales', 'channels')}</span>
            <span className="text-zinc-600">·</span>
            <span><strong>1</strong> {tr('campaña', 'campaign')}</span>
          </div>
        </div>

        {/* ── CUADRANTE D: RESULTS ── */}
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/60 backdrop-blur-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-amber-400" />
                <h2 className="text-base font-medium text-white tracking-tight">{tr('D. Resultados', 'D. Results')}</h2>
              </div>
              <span className="text-xs text-zinc-500 font-mono">{tr('RENDIMIENTO DE CAMPAÑA', 'CAMPAIGN PERFORMANCE')}</span>
            </div>

            <p className="text-xs text-zinc-400 font-light mb-4">
              {tr('Métricas reales de impacto comercial atribuido a las campañas y Golden Links.', 'Real business impact metrics attributed to campaigns and Golden Links.')}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
              <div className="p-3 rounded-xl bg-zinc-900/40 border border-zinc-800/70">
                <span className="text-[10px] font-mono text-zinc-500 uppercase block">{tr('Contenido distribuido', 'Content distributed')}</span>
                <span className="text-lg font-light text-white">{performance?.contentDistributed ?? 5}</span>
              </div>

              <div className="p-3 rounded-xl bg-zinc-900/40 border border-zinc-800/70">
                <span className="text-[10px] font-mono text-zinc-500 uppercase block">{tr('Alcance', 'Reach')}</span>
                <span className="text-lg font-light text-zinc-400">{performance?.reach !== null && performance?.reach !== undefined ? performance.reach.toLocaleString() : '—'}</span>
              </div>

              <div className="p-3 rounded-xl bg-zinc-900/40 border border-zinc-800/70">
                <span className="text-[10px] font-mono text-zinc-500 uppercase block">{tr('Clics (Golden Links)', 'Clicks (Golden Links)')}</span>
                <span className="text-lg font-light text-indigo-300">{performance?.clicks !== null && performance?.clicks !== undefined ? performance.clicks : '—'}</span>
              </div>

              <div className="p-3 rounded-xl bg-zinc-900/40 border border-zinc-800/70">
                <span className="text-[10px] font-mono text-zinc-500 uppercase block">{tr('Conversaciones de Hermes', 'Hermes conversations')}</span>
                <span className="text-lg font-light text-purple-300">{performance?.hermesConversations ?? 0}</span>
              </div>

              <div className="p-3 rounded-xl bg-zinc-900/40 border border-zinc-800/70">
                <span className="text-[10px] font-mono text-zinc-500 uppercase block">{tr('Leads calificados', 'Qualified leads')}</span>
                <span className="text-lg font-light text-emerald-300">{performance?.qualifiedLeads ?? 0}</span>
              </div>

              <div className="p-3 rounded-xl bg-zinc-900/40 border border-zinc-800/70">
                <span className="text-[10px] font-mono text-zinc-500 uppercase block">{tr('Reuniones agendadas', 'Meetings booked')}</span>
                <span className="text-lg font-light text-amber-300">{performance?.meetingsBooked ?? 0}</span>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-zinc-900/30 border border-zinc-800/60 flex items-center justify-between text-xs text-zinc-500">
            <span>{tr('Oportunidades cerradas:', 'Closed opportunities:')} <strong className="text-white">{performance?.opportunities !== null && performance?.opportunities !== undefined ? performance.opportunities : '—'}</strong></span>
            <span className="text-[11px] font-mono">{tr('Ventana: últimos 7 días', 'Window: last 7 days')}</span>
          </div>
        </div>
      </div>

      {/* ── CLOSED-LOOP STRATEGIC LEARNING CARD ── */}
      {insight && (
        <div className="rounded-2xl border border-purple-500/20 bg-gradient-to-r from-purple-950/20 via-zinc-950/40 to-indigo-950/20 p-6 backdrop-blur-xl">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400 shrink-0">
              <Zap className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Badge className="bg-purple-500/20 text-purple-300 border-purple-500/40 text-[10px] font-mono uppercase">
                  {tr('Aprendizaje Estratégico de Hermes', 'Hermes Strategic Learning')}
                </Badge>
                <span className="text-xs text-zinc-500">{insight.metricComparison}</span>
              </div>
              <h4 className="text-sm font-medium text-white">{insight.headline}</h4>
              <p className="text-xs text-zinc-300 font-light leading-relaxed">
                {insight.recommendation}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ── CAMPAIGN CONTENT REVIEW DRAWER ── */}
      <CampaignReviewDrawer
        isOpen={reviewDrawerOpen}
        onClose={() => setReviewDrawerOpen(false)}
        campaign={campaign}
        onPieceUpdated={handlePieceUpdated}
      />

      {/* ── SOVEREIGN DISTRIBUTION CHANNELS DRAWER ── */}
      <DistributionChannelsDrawer
        isOpen={channelsDrawerOpen}
        onClose={() => setChannelsDrawerOpen(false)}
        tenantSlug={organizationSlug}
      />
    </div>
  );
}
