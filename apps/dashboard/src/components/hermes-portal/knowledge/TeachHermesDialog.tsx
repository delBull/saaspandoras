import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FileText, 
  Globe, 
  MessageCircle, 
  Building2, 
  ShieldAlert, 
  ArrowLeft, 
  Terminal, 
  LayoutGrid, 
  Send, 
  Paperclip, 
  UploadCloud, 
  CheckCircle2, 
  Sparkles, 
  Plus, 
  Trash2, 
  HelpCircle,
  AlertCircle
} from 'lucide-react';
import type { KnowledgeSourceView } from '@saasfly/shared';
import { usePortalI18n } from '@/components/i18n/PortalI18nProvider';

export interface TeachPayload {
  type: KnowledgeSourceView['type'];
  title: string;
  content: string;
}

interface TeachHermesDialogProps {
  onClose: () => void;
  onSelect: (payload: TeachPayload) => Promise<unknown>;
}

interface StandardOption {
  type: KnowledgeSourceView['type'];
  icon: React.ReactElement;
  title: string;
  desc: string;
}

interface FaqPair {
  id: string;
  question: string;
  answer: string;
}

/**
 * Client-side pre-flight limits. The server is the authority (`MAX_KNOWLEDGE_CONTENT_CHARS`
 * in `@saasfly/hermes-core`, enforced in POST /api/v1/hermes/knowledge); these values only
 * exist to fail fast with an actionable message instead of a serverless body-limit error.
 */
const MAX_CLIENT_CONTENT_CHARS = 450_000;
const MAX_CLIENT_FILE_BYTES = 900_000;

const PAYLOAD_TOO_LARGE_MESSAGE_EN =
  'The content exceeds the ingestion limit (≈450,000 characters / 900 KB). Split the document into smaller parts or upload a summary.';

const PAYLOAD_TOO_LARGE_MESSAGE =
  'El contenido excede el límite admitido por la ingesta (≈450,000 caracteres / 900 KB). Divide el documento en partes más pequeñas o sube un resumen.';

/**
 * The body limit that actually fails is measured in bytes, not characters, so multi-byte
 * text (acentos, CJK) must be measured after UTF-8 encoding.
 */
function exceedsClientPayloadLimit(text: string): boolean {
  if (text.length > MAX_CLIENT_CONTENT_CHARS) return true;
  return new TextEncoder().encode(text).length > MAX_CLIENT_FILE_BYTES;
}

export function TeachHermesDialog({ onClose, onSelect }: TeachHermesDialogProps) {
  const { tr } = usePortalI18n();
  const [mode, setMode] = useState<'SELECT_MODE' | 'STANDARD' | 'TERMINAL'>('SELECT_MODE');
  const [selectedType, setSelectedType] = useState<KnowledgeSourceView['type'] | null>(null);

  // Global Ingestion Processing State with Rich Animation
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStep, setProcessingStep] = useState<string>('');
  const [successInfo, setSuccessInfo] = useState<{ title: string; type: string } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const standardOptions: StandardOption[] = [
    { type: 'DOCUMENT', icon: <FileText className="w-5 h-5" />, title: tr('Documento / Archivo', 'Document / File'), desc: tr('Sube Markdown (.md), TXT, CSV, JSON o HTML', 'Upload Markdown (.md), TXT, CSV, JSON or HTML') },
    { type: 'URL', icon: <Globe className="w-5 h-5" />, title: tr('Página Web / URL', 'Web Page / URL'), desc: tr('Hermes analiza y extrae conocimiento desde enlaces', 'Hermes analyzes and extracts knowledge from links') },
    { type: 'FAQ', icon: <MessageCircle className="w-5 h-5" />, title: tr('Teach FAQ (Preguntas y Respuestas)', 'Teach FAQ (Questions and Answers)'), desc: tr('Estructura preguntas frecuentes y respuestas o copia y pega', 'Structure frequently asked questions and answers or copy and paste') },
    { type: 'BUSINESS_INFO', icon: <Building2 className="w-5 h-5" />, title: tr('Información del Negocio', 'Business Information'), desc: tr('Describe tu modelo comercial, catálogo, precios y servicios', 'Describe your business model, catalog, prices and services') },
    { type: 'BUSINESS_RULE', icon: <ShieldAlert className="w-5 h-5" />, title: tr('Reglas de Operación', 'Operating Rules'), desc: tr('Políticas de reembolso, escalamiento, límites y excepciones', 'Refund policies, escalation, limits and exceptions') }
  ];

  const handleExecuteIngestion = async (payload: TeachPayload) => {
    setIsProcessing(true);
    setSuccessInfo(null);
    setErrorMessage(null);
    setProcessingStep(tr('Hermes analizando conocimiento...', 'Hermes analyzing knowledge...'));

    const timer1 = setTimeout(() => {
      setProcessingStep(tr('Clasificando y proyectando el conocimiento (governance)...', 'Classifying and projecting knowledge (governance)...'));
    }, 700);

    const timer2 = setTimeout(() => {
      setProcessingStep(tr('Registrando la propuesta de conocimiento y su auditoría...', 'Registering the knowledge proposal and its audit...'));
    }, 1400);

    try {
      await onSelect(payload);
      clearTimeout(timer1);
      clearTimeout(timer2);
      setProcessingStep(tr('Solicitud procesada por el Knowledge Runtime.', 'Request processed by the Knowledge Runtime.'));
      setSuccessInfo({ title: payload.title, type: payload.type });

      // Keep success state briefly so user sees the confirmation animation
      setTimeout(() => {
        setIsProcessing(false);
        onClose();
      }, 1500);
    } catch (err: unknown) {
      clearTimeout(timer1);
      clearTimeout(timer2);
      const msg = err instanceof Error ? err.message : tr('Error al inyectar conocimiento a Hermes. Verifica la conexión o el formato.', 'Error injecting knowledge into Hermes. Check the connection or format.');
      setErrorMessage(msg);
      setProcessingStep(tr('Error en el procesamiento', 'Processing error'));
      console.error('Error al inyectar conocimiento a Hermes:', err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => { if (!isProcessing && !errorMessage) onClose(); }}
        className="absolute inset-0 bg-black/75 backdrop-blur-md"
      />
      <motion.div 
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-2xl bg-[#09090E] border border-white/10 rounded-2xl shadow-[0_0_50px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Processing Overlay Animation */}
        <AnimatePresence>
          {isProcessing && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-50 bg-[#09090E]/95 backdrop-blur-md flex flex-col items-center justify-center p-8 text-center"
            >
              {!errorMessage ? (
                <>
                  <div className="relative mb-6">
                    <div className="w-20 h-20 rounded-full border-2 border-purple-500/30 border-t-purple-400 animate-spin" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Sparkles className="w-8 h-8 text-purple-400 animate-pulse" />
                    </div>
                  </div>
                  
                  <h3 className="text-xl font-medium text-white mb-2">
                    {successInfo ? tr('Conocimiento Recibido', 'Knowledge Received') : tr('Hermes Ingestando Conocimiento', 'Hermes Ingesting Knowledge')}
                  </h3>
                  
                  <p className="text-sm text-purple-300 font-mono animate-pulse max-w-md">
                    {processingStep}
                  </p>

                  {successInfo && (
                    <motion.div 
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="mt-4 flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{successInfo.title}</span>
                    </motion.div>
                  )}
                </>
              ) : (
                <div className="flex flex-col items-center max-w-md animate-in fade-in zoom-in-95 duration-300">
                  <div className="p-4 rounded-full bg-rose-500/10 border border-rose-500/30 text-rose-400 mb-4">
                    <AlertCircle className="w-10 h-10" />
                  </div>
                  <h3 className="text-xl font-semibold text-white mb-2">{tr('Fallo en la Ingesta', 'Ingestion Failed')}</h3>
                  <p className="text-xs text-rose-300 font-mono mb-6 bg-rose-950/40 p-3 rounded-xl border border-rose-500/20 leading-relaxed text-left">
                    {errorMessage}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsProcessing(false);
                      setErrorMessage(null);
                    }}
                    className="px-6 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-mono transition-colors cursor-pointer"
                  >
                    {tr('Regresar e Intentar de Nuevo', 'Go Back and Try Again')}
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {mode === 'SELECT_MODE' && (
            <motion.div
              key="select-mode"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <div className="p-6 border-b border-white/5 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-light text-white mb-1">{tr('Enseñar a Hermes', 'Teach Hermes')}</h2>
                  <p className="text-white/60 text-sm">{tr('Elige la modalidad de entrada para alimentar la memoria del agente.', 'Choose the input mode to feed the agent\'s memory.')}</p>
                </div>
                <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20">
                  <Terminal className="w-6 h-6 text-purple-400" />
                </div>
              </div>
              
              <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setMode('TERMINAL')}
                  className="flex flex-col items-center justify-center gap-4 p-8 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.06] hover:border-purple-500/30 transition-all text-center group cursor-pointer"
                >
                  <div className="p-4 rounded-full bg-black/50 text-white/60 group-hover:text-purple-400 group-hover:bg-purple-500/10 border border-white/5 transition-colors">
                    <Terminal className="w-8 h-8" />
                  </div>
                  <div>
                    <div className="text-white/90 font-medium mb-1">{tr('Nexus Terminal', 'Nexus Terminal')}</div>
                    <div className="text-sm text-white/50 px-4">{tr('CLI conversacional interactivo para subir archivos, pegar enlaces o dictar conocimiento.', 'Interactive conversational CLI to upload files, paste links, or dictate knowledge.')}</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMode('STANDARD')}
                  className="flex flex-col items-center justify-center gap-4 p-8 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.06] hover:border-emerald-500/30 transition-all text-center group cursor-pointer"
                >
                  <div className="p-4 rounded-full bg-black/50 text-white/60 group-hover:text-emerald-400 group-hover:bg-emerald-500/10 border border-white/5 transition-colors">
                    <LayoutGrid className="w-8 h-8" />
                  </div>
                  <div>
                    <div className="text-white/90 font-medium mb-1">{tr('Interfaz Estándar', 'Standard Interface')}</div>
                    <div className="text-sm text-white/50 px-4">{tr('Formularios guiados y estructurados para subir documentos, FAQs, URLs y reglas.', 'Guided, structured forms to upload documents, FAQs, URLs, and rules.')}</div>
                  </div>
                </button>
              </div>
              
              <div className="p-4 border-t border-white/5 bg-white/[0.01] flex justify-end">
                <button 
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-white/60 hover:text-white transition-colors cursor-pointer text-sm"
                >
                  {tr('Cancelar', 'Cancel')}
                </button>
              </div>
            </motion.div>
          )}

          {mode === 'STANDARD' && !selectedType && (
            <motion.div
              key="standard-selection"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <div className="p-6 border-b border-white/5 flex items-center gap-4">
                <button 
                  type="button"
                  onClick={() => setMode('SELECT_MODE')} 
                  className="p-2 -ml-2 rounded-lg text-white/40 hover:text-white/90 hover:bg-white/5 transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div>
                  <h2 className="text-xl font-light text-white mb-0.5">{tr('Entrada Estándar', 'Standard Input')}</h2>
                  <p className="text-xs text-white/60">{tr('Selecciona el tipo de conocimiento que deseas inyectar a Hermes.', 'Select the type of knowledge you want to inject into Hermes.')}</p>
                </div>
              </div>
              
              <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-h-[60vh] overflow-y-auto">
                {standardOptions.map(opt => (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => setSelectedType(opt.type)}
                    className="flex items-start gap-4 p-4 rounded-xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.06] hover:border-emerald-500/30 transition-all text-left group cursor-pointer"
                  >
                    <div className="p-3 rounded-lg bg-black/50 text-white/60 group-hover:text-emerald-400 border border-white/5 transition-colors shrink-0">
                      {opt.icon}
                    </div>
                    <div>
                      <div className="text-white/90 font-medium text-sm mb-1">{opt.title}</div>
                      <div className="text-xs text-white/50 leading-relaxed">{opt.desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {mode === 'STANDARD' && selectedType && (
            <motion.div
              key="standard-form"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="flex flex-col h-full overflow-hidden"
            >
              <TeachForm 
                type={selectedType} 
                onBack={() => setSelectedType(null)} 
                onSubmit={handleExecuteIngestion}
              />
            </motion.div>
          )}

          {mode === 'TERMINAL' && (
             <motion.div
              key="terminal-mode"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="flex flex-col h-[600px] max-h-[85vh]"
            >
              <TeachTerminal onBack={() => setMode('SELECT_MODE')} onSubmit={handleExecuteIngestion} />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

// --------------------------------------------------------------------------
// Standard Form Component with URL styling, FAQ Q&A builder, and File Drop
// --------------------------------------------------------------------------

function TeachForm({ 
  type, 
  onBack, 
  onSubmit 
}: { 
  type: KnowledgeSourceView['type']; 
  onBack: () => void; 
  onSubmit: (payload: TeachPayload) => Promise<unknown> | void;
}) {
  const { tr } = usePortalI18n();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  
  // Specific states for File upload
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Specific state for FAQ builder
  const [faqMode, setFaqMode] = useState<'structured' | 'freeform'>('structured');
  const [faqPairs, setFaqPairs] = useState<FaqPair[]>([
    { id: '1', question: '', answer: '' },
  ]);

  const handleFile = (file: File) => {
    setFileError(null);
    const lowerName = file.name.toLowerCase();

    // Reject binary PDFs cleanly to avoid binary mojibake and payload exhaustion
    if (lowerName.endsWith('.pdf')) {
      setFileName(null);
      setFileSize(null);
      setContent('');
      setFileError(tr('Los archivos PDF contienen codificación binaria y no se procesan de forma limpia como texto plano. Por favor copia y pega el texto de tu documento o súbelo en formato Markdown (.md), TXT, CSV o JSON.', 'PDF files contain binary encoding and are not processed cleanly as plain text. Please copy and paste the text from your document or upload it in Markdown (.md), TXT, CSV, or JSON format.'));
      return;
    }

    // Pre-flight size check: the server rejects > MAX_KNOWLEDGE_CONTENT_CHARS, and the
    // serverless body limit is 1 MB. Fail here with an actionable message.
    if (file.size > MAX_CLIENT_FILE_BYTES) {
      setFileName(null);
      setFileSize(null);
      setContent('');
      setFileError(tr(PAYLOAD_TOO_LARGE_MESSAGE, PAYLOAD_TOO_LARGE_MESSAGE_EN));
      return;
    }

    setFileName(file.name);
    setFileSize(`${(file.size / 1024).toFixed(1)} KB`);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, ''));
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = (e.target?.result as string) || '';
      if (exceedsClientPayloadLimit(text)) {
        setFileError(tr(PAYLOAD_TOO_LARGE_MESSAGE, PAYLOAD_TOO_LARGE_MESSAGE_EN));
        setContent('');
        return;
      }
      setContent(text);
    };
    reader.readAsText(file);
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      handleFile(droppedFile);
    }
  };

  // FAQ item helpers
  const addFaqPair = () => {
    setFaqPairs(prev => [...prev, { id: String(Date.now()), question: '', answer: '' }]);
  };

  const removeFaqPair = (id: string) => {
    if (faqPairs.length <= 1) return;
    setFaqPairs(prev => prev.filter(p => p.id !== id));
  };

  const updateFaqQuestion = (id: string, q: string) => {
    setFaqPairs(prev => prev.map(p => p.id === id ? { ...p, question: q } : p));
  };

  const updateFaqAnswer = (id: string, a: string) => {
    setFaqPairs(prev => prev.map(p => p.id === id ? { ...p, answer: a } : p));
  };

  const getFormTitle = () => {
    switch (type) {
      case 'DOCUMENT': return tr('Cargar Documento', 'Upload Document');
      case 'URL': return tr('Aprender desde URL', 'Learn from URL');
      case 'FAQ': return tr('Enseñar Preguntas Frecuentes (FAQ)', 'Teach Frequently Asked Questions (FAQ)');
      case 'BUSINESS_INFO': return tr('Información del Negocio', 'Business Information');
      case 'BUSINESS_RULE': return tr('Reglas y Políticas', 'Rules and Policies');
      default: return tr('Enseñar a Hermes', 'Teach Hermes');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    let finalContent = content;
    if (type === 'FAQ' && faqMode === 'structured') {
      const compiled = faqPairs
        .filter(p => p.question.trim() || p.answer.trim())
        .map((p, idx) => `[Q${idx + 1}]: ${p.question.trim()}\n[A${idx + 1}]: ${p.answer.trim()}`)
        .join('\n\n');
      finalContent = compiled;
    }

    if (title.trim() && finalContent.trim()) {
      // handleExecuteIngestion owns error reporting; it never rejects.
      void onSubmit({ type, title: title.trim(), content: finalContent.trim() });
    }
  };

  const isFormValid = () => {
    if (!title.trim()) return false;
    if (type === 'FAQ' && faqMode === 'structured') {
      return faqPairs.some(p => p.question.trim() && p.answer.trim());
    }
    return Boolean(content.trim());
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col h-full overflow-hidden">
      {/* Hidden file input */}
      <input 
        id="standard-file-input"
        ref={fileInputRef} 
        type="file" 
        className="hidden" 
        accept=".txt,.md,.markdown,.csv,.json,.html"
        onChange={(e) => {
          const pickedFile = e.target.files?.[0];
          if (pickedFile) {
            handleFile(pickedFile);
          }
          // Reset so re-selecting the same file (e.g. after a rejection) fires onChange again.
          e.target.value = '';
        }}
      />

      <div className="p-6 border-b border-white/5 flex items-center gap-4 shrink-0">
        <button 
          type="button"
          onClick={onBack}
          className="p-2 -ml-2 rounded-lg text-white/40 hover:text-white/90 hover:bg-white/5 transition-all cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-xl font-medium text-white">{getFormTitle()}</h2>
          <p className="text-xs text-white/50">
            {type === 'URL' && tr('Ingresa una URL pública o documentación de referencia.', 'Enter a public URL or reference documentation.')}
            {type === 'DOCUMENT' && tr('Carga archivos de texto, Markdown, JSON o arrástralos directamente.', 'Upload text, Markdown, or JSON files or drag them directly.')}
            {type === 'FAQ' && tr('Organiza preguntas y respuestas directas que Hermes responderá con precisión.', 'Organize direct questions and answers that Hermes will answer accurately.')}
            {type === 'BUSINESS_INFO' && tr('Describe tu catálogo, precios, horarios y propuesta de valor.', 'Describe your catalog, prices, hours, and value proposition.')}
            {type === 'BUSINESS_RULE' && tr('Define qué puede o no puede autorizar Hermes.', 'Define what Hermes may or may not authorize.')}
          </p>
        </div>
      </div>
      
      <div className="p-6 flex flex-col gap-5 overflow-y-auto max-h-[60vh]">
        {/* Title / Classification field */}
        <div className="space-y-1.5">
          <label htmlFor="knowledge-title-input" className="text-xs font-mono uppercase tracking-wider text-white/70">
            {type === 'FAQ' ? tr('Título / Clasificación de la FAQ', 'FAQ Title / Classification') : tr('Título o Categoría', 'Title or Category')}
          </label>
          <input 
            id="knowledge-title-input"
            type="text" 
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full bg-black/50 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-white/30 focus:outline-none focus:border-purple-500/50 transition-colors"
            placeholder={
              type === 'FAQ' 
                ? tr('Ej. Preguntas Frecuentes de Inversión y Precios', 'e.g. Investment and Pricing FAQ')
                : type === 'URL'
                ? tr('Ej. Documentación Oficial de API / Landing Page', 'e.g. Official API Documentation / Landing Page')
                : tr('Ej. Resumen General del Negocio', 'e.g. General Business Overview')
            }
          />
        </div>

        {/* URL SPECIFIC INPUT */}
        {type === 'URL' && (
          <div className="space-y-2">
            <label htmlFor="knowledge-url-input" className="text-xs font-mono uppercase tracking-wider text-white/70">
              {tr('URL de la fuente (Web / Landing / Documentación)', 'Source URL (Web / Landing / Documentation)')}
            </label>
            <div className="flex items-center gap-3 bg-black/60 border border-white/10 rounded-xl px-4 py-3 focus-within:border-emerald-500/50 focus-within:ring-1 focus-within:ring-emerald-500/30 transition-all">
              <Globe className="w-5 h-5 text-emerald-400 shrink-0" />
              <input 
                id="knowledge-url-input"
                type="url"
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={tr('https://ejemplo.com/precios-o-faq', 'https://example.com/pricing-or-faq')}
                className="w-full bg-transparent text-sm text-white placeholder-white/30 focus:outline-none font-mono"
              />
            </div>
            <p className="text-[11px] text-white/40">
              {tr('Hermes visitará la página, extraerá el contenido relevante y construirá el grafo de memoria para responder a clientes.', 'Hermes will visit the page, extract the relevant content, and build the memory graph to answer customers.')}
            </p>
          </div>
        )}

        {/* DOCUMENT SPECIFIC INPUT */}
        {type === 'DOCUMENT' && (
          <div className="space-y-2">
            <label htmlFor="standard-file-input" className="text-xs font-mono uppercase tracking-wider text-white/70">
              {tr('Archivo o Documento', 'File or Document')}
            </label>
            <button 
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              className={`w-full min-h-[160px] p-6 rounded-xl border-2 border-dashed flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                isDragging 
                  ? 'border-purple-500 bg-purple-500/10' 
                  : 'border-white/10 bg-black/40 hover:bg-white/[0.03] hover:border-purple-500/40'
              }`}
            >
              <UploadCloud className="w-10 h-10 mb-2 text-purple-400/80 animate-bounce" />
              <div className="text-sm font-medium text-white/90">
                {fileName ? tr(`Archivo seleccionado: ${fileName} (${fileSize})`, `Selected file: ${fileName} (${fileSize})`) : tr('Haz clic para seleccionar o arrastra el documento aquí', 'Click to select or drag the document here')}
              </div>
              <div className="text-xs text-white/40 mt-1">
                {tr('Formatos soportados: Markdown (.md), TXT, CSV, JSON, HTML', 'Supported formats: Markdown (.md), TXT, CSV, JSON, HTML')}
              </div>
              {fileName && (
                <div className="mt-3 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{tr('Contenido leído y listo para inyectar', 'Content read and ready to inject')}</span>
                </div>
              )}
            </button>

            {fileError && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{fileError}</span>
              </div>
            )}

            {/* Optional manual fallback text preview */}
            <details className="mt-2 text-xs text-white/50">
              <summary className="cursor-pointer hover:text-white/80 transition-colors">
                {tr('Ver / editar contenido extraído en texto', 'View / edit extracted text content')} ({content.length} {tr('caracteres', 'characters')})
              </summary>
              <textarea 
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full h-32 mt-2 bg-black/60 border border-white/10 rounded-xl p-3 text-white font-mono text-xs focus:outline-none focus:border-purple-500/50 resize-none"
                placeholder={tr('Pega texto alternativo directamente si lo prefieres...', 'Paste alternative text directly if you prefer...')}
              />
            </details>
          </div>
        )}

        {/* FAQ SPECIFIC BUILDER */}
        {type === 'FAQ' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <span className="text-xs font-mono uppercase tracking-wider text-white/70">
                {tr('Modalidad de Entrada FAQ', 'FAQ Input Mode')}
              </span>
              <div className="flex rounded-lg bg-black/50 p-1 border border-white/10 text-xs">
                <button
                  type="button"
                  onClick={() => setFaqMode('structured')}
                  className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                    faqMode === 'structured' 
                      ? 'bg-purple-600/30 text-purple-300 font-medium' 
                      : 'text-white/50 hover:text-white'
                  }`}
                >
                  {tr('Bloques Q&A', 'Q&A Blocks')}
                </button>
                <button
                  type="button"
                  onClick={() => setFaqMode('freeform')}
                  className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                    faqMode === 'freeform' 
                      ? 'bg-purple-600/30 text-purple-300 font-medium' 
                      : 'text-white/50 hover:text-white'
                  }`}
                >
                  {tr('Copiar y Pegar Libre', 'Free Copy and Paste')}
                </button>
              </div>
            </div>

            {faqMode === 'structured' ? (
              <div className="space-y-3.5">
                {faqPairs.map((pair, index) => (
                  <div 
                    key={pair.id} 
                    className="p-4 rounded-xl border border-white/5 bg-white/[0.02] space-y-3 relative group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-purple-400 font-semibold flex items-center gap-1.5">
                        <MessageCircle className="w-3.5 h-3.5" />
                        {tr('PREGUNTA', 'QUESTION')} #{index + 1}
                      </span>
                      {faqPairs.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeFaqPair(pair.id)}
                          className="text-white/30 hover:text-red-400 transition-colors p-1 cursor-pointer"
                          title={tr('Eliminar este bloque Q&A', 'Delete this Q&A block')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label htmlFor={`faq-q-${pair.id}`} className="text-[11px] text-white/50 font-mono block">
                        {tr('Q (Pregunta):', 'Q (Question):')}
                      </label>
                      <input 
                        id={`faq-q-${pair.id}`}
                        type="text"
                        value={pair.question}
                        onChange={(e) => updateFaqQuestion(pair.id, e.target.value)}
                        placeholder={tr('Ej. ¿Cuál es la inversión mínima para participar?', 'e.g. What is the minimum investment to participate?')}
                        className="w-full bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-purple-500/50"
                      />
                    </div>

                    <div className="space-y-1">
                      <label htmlFor={`faq-a-${pair.id}`} className="text-[11px] text-white/50 font-mono block">
                        {tr('A (Respuesta):', 'A (Answer):')}
                      </label>
                      <textarea 
                        id={`faq-a-${pair.id}`}
                        value={pair.answer}
                        onChange={(e) => updateFaqAnswer(pair.id, e.target.value)}
                        placeholder={tr('Ej. La inversión mínima es de 10,000 USD y se liquida en cuotas de USDC.', 'e.g. The minimum investment is 10,000 USD and is settled in USDC installments.')}
                        className="w-full h-16 bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-white/30 focus:outline-none focus:border-purple-500/50 resize-none leading-relaxed"
                      />
                    </div>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={addFaqPair}
                  className="w-full py-2.5 rounded-xl border border-dashed border-white/10 text-white/60 hover:text-white hover:border-purple-500/40 hover:bg-white/[0.02] text-xs font-mono flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{tr('Añadir otra Pregunta y Respuesta', 'Add another Question and Answer')}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="p-3 rounded-lg bg-purple-500/10 border border-purple-500/20 text-xs text-purple-300">
                  <div className="font-semibold mb-1 flex items-center gap-1.5">
                    <HelpCircle className="w-4 h-4" />
                    {tr('Formato recomendado para que Hermes lo entienda:', 'Recommended format for Hermes to understand it:')}
                  </div>
                  <pre className="font-mono text-[11px] text-white/80 bg-black/40 p-2 rounded mt-1 overflow-x-auto">
{tr(`Q: ¿Cuál es el horario de atención?
A: De lunes a viernes de 9:00 a 18:00 hrs.

Q: ¿Hacen envíos a todo México?
A: Sí, contamos con cobertura nacional.`, `Q: What are your business hours?
A: Monday to Friday from 9:00 to 18:00 hrs.

Q: Do you ship across Mexico?
A: Yes, we have nationwide coverage.`)}
                  </pre>
                </div>

                <label htmlFor="faq-freeform-textarea" className="sr-only">
                  {tr('Preguntas y Respuestas en texto libre', 'Free-text Questions and Answers')}
                </label>
                <textarea 
                  id="faq-freeform-textarea"
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full h-44 bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:border-purple-500/50 resize-none font-mono text-xs leading-relaxed"
                  placeholder={tr('Pega aquí tus preguntas y respuestas en cualquier formato legible...', 'Paste your questions and answers here in any readable format...')}
                />
              </div>
            )}
          </div>
        )}

        {/* BUSINESS_INFO & BUSINESS_RULE INPUT */}
        {(type === 'BUSINESS_INFO' || type === 'BUSINESS_RULE') && (
          <div className="space-y-2 flex-grow">
            <label htmlFor="knowledge-detailed-content" className="text-xs font-mono uppercase tracking-wider text-white/70">
              {tr('Contenido Detallado', 'Detailed Content')}
            </label>
            <textarea 
              id="knowledge-detailed-content"
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full h-44 bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:border-purple-500/50 resize-none font-mono text-xs leading-relaxed"
              placeholder={
                type === 'BUSINESS_INFO'
                  ? tr('Describe a qué se dedica tu empresa, qué productos o fracciones ofrece, precios aproximados y valores de marca...', 'Describe what your company does, what products or fractions it offers, approximate prices, and brand values...')
                  : tr('Describe reglas explícitas de operación: Ej. "Si un cliente solicita reembolso después de 30 días, remitir con soporte humano", etc.', 'Describe explicit operating rules: e.g. "If a customer requests a refund after 30 days, refer to human support", etc.')
              }
            />
          </div>
        )}
      </div>
      
      {/* Footer CTA */}
      <div className="p-4 border-t border-white/5 bg-white/[0.01] flex justify-end gap-3 mt-auto shrink-0">
        <button 
          type="button"
          onClick={onBack}
          className="px-4 py-2 text-white/60 hover:text-white transition-colors cursor-pointer text-sm"
        >
          {tr('Atrás', 'Back')}
        </button>
        <button 
          type="submit"
          disabled={!isFormValid()}
          className="px-6 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:opacity-40 disabled:pointer-events-none text-white rounded-xl font-medium transition-all shadow-lg text-sm flex items-center gap-2 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>{tr('Inyectar a Hermes', 'Inject into Hermes')}</span>
        </button>
      </div>
    </form>
  );
}

// --------------------------------------------------------------------------
// Teach Terminal Component with Native File Picker & Drag-and-Drop
// --------------------------------------------------------------------------

function TeachTerminal({ 
  onBack, 
  onSubmit 
}: { 
  onBack: () => void; 
  onSubmit: (payload: TeachPayload) => Promise<unknown>;
}) {
  const { tr } = usePortalI18n();
  const [messages, setMessages] = useState<{role: 'system' | 'user', text: string}[]>([
    { role: 'system', text: 'Hermes Nexus Terminal v1.1.0-sovereign' },
    { role: 'system', text: tr('Arrastra archivos a esta ventana, haz clic en el clip 📎 para examinar documentos, o escribe conocimiento libre.', 'Drag files into this window, click the 📎 clip to browse documents, or type free knowledge.') },
  ]);
  const [input, setInput] = useState('');
  const [isTerminalDragging, setIsTerminalDragging] = useState(false);
  const terminalFileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;
    
    const currentInput = input;
    setMessages(prev => [...prev, { role: 'user', text: currentInput }]);
    setInput('');

    setMessages(prev => [...prev, { role: 'system', text: tr('Clasificando la entrada y preparando la ingesta...', 'Classifying input and preparing ingestion...') }]);
    
    let type: KnowledgeSourceView['type'] = 'BUSINESS_INFO';
    if (currentInput.startsWith('http://') || currentInput.startsWith('https://')) type = 'URL';
    else if (currentInput.includes('?') || currentInput.toLowerCase().includes('faq')) type = 'FAQ';
    else if (currentInput.length > 200) type = 'DOCUMENT';

    if (exceedsClientPayloadLimit(currentInput)) {
      setMessages(prev => [
        ...prev,
        { role: 'system', text: `✗ ${tr(PAYLOAD_TOO_LARGE_MESSAGE, PAYLOAD_TOO_LARGE_MESSAGE_EN)}` }
      ]);
      return;
    }

    try {
      await onSubmit({
        type,
        title: `${tr('Ingesta de Terminal', 'Terminal Ingest')} (${type}) - ${new Date().toLocaleTimeString()}`,
        content: currentInput
      });
      setMessages(prev => [
        ...prev,
        { role: 'system', text: tr('✓ Fuente procesada por el Knowledge Runtime. El hecho propuesto aparece en el panel de conocimiento (requiere aprobación si la política de governance lo exige).', '✓ Source processed by the Knowledge Runtime. The proposed fact appears in the knowledge panel (requires approval if governance policy demands it).') }
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : tr('Error desconocido al inyectar conocimiento.', 'Unknown error injecting knowledge.');
      setMessages(prev => [
        ...prev,
        { role: 'system', text: `✗ ${tr('Error en la ingesta:', 'Ingestion error:')} ${msg}` }
      ]);
    }
  };

  const handleTerminalFile = (file: File) => {
    setMessages(prev => [
      ...prev, 
      { role: 'user', text: `[${tr('Archivo cargado', 'File uploaded')}: ${file.name} (${(file.size / 1024).toFixed(1)} KB)]` }
    ]);
    
    const isPdf = file.name.toLowerCase().endsWith('.pdf');
    if (isPdf) {
      setMessages(prev => [
        ...prev,
        { role: 'system', text: tr('✗ Rechazado: Los archivos PDF contienen codificación binaria y no se pueden parsear directamente. Por favor sube archivos Markdown (.md), TXT, CSV o JSON.', '✗ Rejected: PDF files contain binary encoding and cannot be parsed directly. Please upload Markdown (.md), TXT, CSV, or JSON files.') }
      ]);
      return;
    }

    if (file.size > MAX_CLIENT_FILE_BYTES) {
      setMessages(prev => [
        ...prev,
        { role: 'system', text: `✗ ${tr(PAYLOAD_TOO_LARGE_MESSAGE, PAYLOAD_TOO_LARGE_MESSAGE_EN)}` }
      ]);
      return;
    }

    setMessages(prev => [
      ...prev, 
      { role: 'system', text: tr(`Leyendo ${file.name} y enviando la ingesta...`, `Reading ${file.name} and sending ingestion...`) }
    ]);

    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = (e.target?.result as string) || '';
      if (!text.trim()) {
        setMessages(prev => [
          ...prev,
          { role: 'system', text: tr('✗ Error: El archivo está vacío.', '✗ Error: The file is empty.') }
        ]);
        return;
      }

      if (exceedsClientPayloadLimit(text)) {
        setMessages(prev => [
          ...prev,
          { role: 'system', text: `✗ ${tr(PAYLOAD_TOO_LARGE_MESSAGE, PAYLOAD_TOO_LARGE_MESSAGE_EN)}` }
        ]);
        return;
      }

      try {
        await onSubmit({
          type: 'DOCUMENT',
          title: `${tr('Documento', 'Document')}: ${file.name}`,
          content: text.trim()
        });
        setMessages(prev => [
          ...prev,
          { role: 'system', text: tr(`✓ Archivo '${file.name}' recibido y procesado por el Knowledge Runtime (estado real visible en el panel de conocimiento).`, `✓ File '${file.name}' received and processed by the Knowledge Runtime (real status visible in the knowledge panel).`) }
        ]);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : tr('Error procesando el archivo.', 'Error processing the file.');
        setMessages(prev => [
          ...prev,
          { role: 'system', text: `✗ ${tr('Fallo al integrar archivo:', 'Failed to integrate file:')} ${msg}` }
        ]);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div 
      className="flex flex-col h-full bg-[#0C0C12] relative overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setIsTerminalDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsTerminalDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsTerminalDragging(false);
        const droppedTerminalFile = e.dataTransfer.files?.[0];
        if (droppedTerminalFile) {
          void handleTerminalFile(droppedTerminalFile);
        }
      }}
    >
      {/* Hidden file input for Terminal Paperclip */}
      <input 
        id="terminal-file-input"
        ref={terminalFileInputRef} 
        type="file" 
        className="hidden" 
        accept=".txt,.md,.markdown,.csv,.json,.html"
        onChange={(e) => {
          const pickedTerminalFile = e.target.files?.[0];
          if (pickedTerminalFile) {
            void handleTerminalFile(pickedTerminalFile);
          }
          // Reset so re-selecting the same file (e.g. after a rejection) fires onChange again.
          e.target.value = '';
        }}
      />

      {/* Drag Over Overlay */}
      {isTerminalDragging && (
        <div className="absolute inset-0 z-30 bg-purple-950/80 backdrop-blur-sm border-2 border-dashed border-purple-400 flex flex-col items-center justify-center pointer-events-none">
          <UploadCloud className="w-12 h-12 text-purple-300 animate-bounce mb-2" />
          <div className="text-white font-mono text-sm font-semibold">{tr('Suelta el archivo aquí para inyectarlo en Hermes', 'Drop the file here to inject it into Hermes')}</div>
        </div>
      )}

      {/* Header */}
      <div className="p-4 border-b border-white/5 flex items-center justify-between bg-black/30 shrink-0">
        <div className="flex items-center gap-3">
          <button 
            type="button"
            onClick={onBack}
            className="p-1.5 -ml-1 rounded-lg text-white/40 hover:text-white/90 hover:bg-white/5 transition-all cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-purple-400" />
            <span className="text-sm font-mono text-white/90">nexus@hermes:~/knowledge</span>
          </div>
        </div>
        <div className="text-[11px] font-mono text-white/40 hidden sm:block">
          {tr('Presiona Enter para enviar', 'Press Enter to send')}
        </div>
      </div>

      {/* Console output */}
      <div className="flex-1 overflow-y-auto p-6 font-mono text-xs sm:text-sm space-y-4">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-xl px-4 py-3 leading-relaxed ${
              msg.role === 'user' 
                ? 'bg-purple-600/20 text-purple-100 border border-purple-500/30' 
                : 'bg-white/5 text-emerald-300/90 border border-white/10'
            }`}>
              {msg.role === 'system' && <span className="text-emerald-500 mr-2 font-bold">❯</span>}
              {msg.text}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input row */}
      <div className="p-4 border-t border-white/5 bg-black/40 shrink-0">
        <div className="flex items-center gap-2 bg-black/60 border border-white/10 rounded-xl p-2 focus-within:border-purple-500/50 transition-colors">
          <button 
            type="button"
            onClick={() => terminalFileInputRef.current?.click()}
            title={tr('Subir archivo o documento (PDF, TXT, MD, CSV, JSON)', 'Upload file or document (PDF, TXT, MD, CSV, JSON)')}
            className="p-2 text-white/50 hover:text-purple-300 hover:bg-white/5 rounded-lg transition-colors cursor-pointer"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <label htmlFor="terminal-chat-input" className="sr-only">
            {tr('Escribe conocimiento o pega una URL', 'Type knowledge or paste a URL')}
          </label>
          <input
            id="terminal-chat-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                void handleSend();
              }
            }}
            placeholder={tr('Escribe conocimiento, pega una URL o sube un documento...', 'Type knowledge, paste a URL, or upload a document...')}
            className="flex-1 bg-transparent text-white placeholder-white/30 focus:outline-none text-xs sm:text-sm font-mono"
          />
          <button 
            type="button"
            onClick={() => void handleSend()}
            disabled={!input.trim()}
            className="p-2 text-white hover:text-purple-400 disabled:opacity-40 disabled:hover:text-white transition-colors bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/30 rounded-lg cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
