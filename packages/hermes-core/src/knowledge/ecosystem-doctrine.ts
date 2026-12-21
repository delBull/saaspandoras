/**
 * 🏛️ Pandora's Ecosystem Canonical Doctrine & Knowledge Claims
 * apps/dashboard/src/lib/@/knowledge/ecosystem-doctrine.ts
 *
 * Single Source of Truth for Pandora's Growth OS & Hermes OS Ecosystem Architecture.
 * Governed under Sovereign Knowledge Vault (K25) and Claim Contract Standards.
 */

import crypto from 'crypto';
import type { GovernedClaim, KnowledgeDisclosureClearance } from './claim-contract-engine';
import { computeCanonicalCidV1ForData } from './ipfs/canonical-cid';

export interface EcosystemDoctrineClaim extends GovernedClaim {
  disclosureClearance: KnowledgeDisclosureClearance;
  targetSurface: 
    | 'GLOBAL'
    | 'ADMIN_PANDORAS'
    | 'DASH_PANDORAS'
    | 'APP_PANDORAS'
    | 'TMA_PANDORAS'
    | 'TMA_HERMES';
  subArea?: string;
}

function computeProvenance(artifactId: string, assertion: string, version: number = 1) {
  const contentHash = crypto.createHash('sha256').update(assertion, 'utf8').digest('hex');
  const ipfsCid = computeCanonicalCidV1ForData({
    artifactId,
    assertion,
    version,
    domain: 'pandoras_ecosystem_doctrine',
  });
  return {
    artifactId,
    contentHash,
    ipfsCid,
    version,
  };
}

// =============================================================================
// DEAL PACK · CELESTE BEACH RESIDENCES & SPA (PDR-63C2E9 v3.0, DRAFT)
// Fuente de verdad: packages/hermes-core/src/packs/celeste/* y Deal Room PDR-63C2E9.
// Clasificación TENANT_RESTRICTED: contexto de deal, no doctrina pública.
// =============================================================================

const CELESTE_DEAL_IDENTITY_ASSERTION =
  "La propuesta vigente con Celeste Beach Residences & Spa es el Deal Room PDR-63C2E9 v3.0, en estado DRAFT, sin firmar ni aceptado. Eduardo es el contacto principal (Dirección Comercial / Propietario) y Annie es la nueva encargada comercial (WhatsApp +52 1 55 2909 3538).";

const CELESTE_SCOPE_BOUNDARIES_ASSERTION =
  "Pandora's diseña, implementa y opera la infraestructura comercial para vender el 50% restante del inventario fraccional de Celeste: estrategia, landing/catálogo, CRM, 4 piezas de contenido/mes, campañas, atención y precalificación, seguimiento, coordinación de solicitudes de Estancia Discovery y medición. Celeste conserva marca, inventario, precio, cierre y relación con el comprador. No incluye operación hotelera, administración del inmueble, estructura legal/financiera, tokenización ni migración de sistemas. La atención es humana asistida y no 24/7; la automatización de WhatsApp requiere validar número, verificación de Meta y plantillas.";

const CELESTE_INVENTORY_PRICING_ASSERTION =
  "Celeste Beach Residences & Spa tiene 104 fracciones disponibles (50% restante del inventario fraccional): 2 recámaras ≈ USD 138,000; 3 recámaras ≈ USD 181,000; ticket promedio USD 155,000 e inventario nominal ≈ USD 16.12M (no es venta ni ingreso). Los precios exactos por tipología y la disponibilidad de una unidad específica se confirman con Celeste antes de comprometerla; no se usan subdivisiones 1/8 ni 1/16 ni un ticket de USD 80,000.";

const CELESTE_INVESTMENT_TERMS_ASSERTION =
  "La inversión del piloto de 90 días de Celeste es: configuración inicial USD 2,500 + operación USD 1,800/mes × 3 meses = USD 7,900 (≈ USD 87/día) por el primer ciclo. La pauta va aparte, USD 1,500–3,000/mes estimado, pagada por Celeste directo a plataformas. Incluye 4 piezas de contenido/mes, seguimiento y reporte semanal. El incentivo por ventas es opcional y adicional, con porcentaje abierto (sin cifra), calculado sobre importe efectivamente cobrado, con ventana de atribución de 90 días, excluyendo prospectos preexistentes y con revisión legal; no sustituye honorarios.";

const CELESTE_DISCOVERY_STAY_ASSERTION =
  'La Estancia Discovery de Celeste cuesta USD 250/noche, descontable del anticipo; las reglas de la "Estancia Discovery" (noches incluidas, disponibilidad, reembolso o descuento y condiciones) están pendientes de confirmar con Celeste.';

const CELESTE_GUARANTEES_LIMITS_ASSERTION =
  "En el piloto con Celeste no se garantizan ventas, prospectos, visitas, rendimientos, plusvalía ni liquidez; se garantiza proceso, operación y medición con reporte semanal. El piloto termina a los 90 días con reporte final y entrega de activos, sin penalización por no renovar. Los activos digitales de la implementación quedan bajo control de Celeste y Pandora's conserva su metodología, herramientas y propiedad intelectual preexistente.";

const CELESTE_PENDING_AND_PLAN_ASSERTION =
  "Datos pendientes de confirmar con Celeste: confirmación escrita de las 104 fracciones y precios por tipología, anticipo y condiciones de pago, definición de venta cerrada, reglas de la Estancia Discovery, presupuesto de pauta y accesos a cuentas publicitarias, activos de marca y derechos de uso, datos legales y facturación, y gate de WhatsApp. El plan de 90 días es: semana 1 diagnóstico y arquitectura; semanas 2–3 implementación; semana 4 lanzamiento sujeto a accesos, materiales y aprobaciones; semanas 5–11 operación; semana 12 reporte final y entrega de activos.";

const CELESTE_THIRD_PARTY_ASSERTION =
  "Posadas/Curamoria comercializa inventario no vendido de Celeste con 8% de comisión (base a confirmar); ese dato es del cliente, no se usa para justificar el precio y no debe presentarse como confirmado.";

export const PANDORAS_ECOSYSTEM_CLAIMS: EcosystemDoctrineClaim[] = [
  // ===========================================================================
  // 1. PUBLIC TIER (Accessible to all: Retail investors, leads, operators, admins)
  // ===========================================================================
  {
    claimId: 'claim_pandoras_growth_os_overview',
    category: 'FACT',
    disclosureClearance: 'PUBLIC',
    targetSurface: 'GLOBAL',
    canonicalAssertion: "Pandora's Growth OS es la infraestructura integral para empresas autónomas que permite desplegar agentes de inteligencia cognitiva, gobernanza descentralizada y tokenización de activos de la economía real (RWA) bajo su propia identidad soberana.",
    permittedPhrasings: [
      "sistema operativo de crecimiento de Pandora's",
      "plataforma para empresas autónomas y tokenización RWA",
      "ecosistema integral de agentes, gobernanza y finanzas descentralizadas",
      'infraestructura para empresas autónomas',
    ],
    provenance: computeProvenance(
      'pandoras-overview-doctrine',
      "Pandora's Growth OS es la infraestructura integral para empresas autónomas que permite desplegar agentes de inteligencia cognitiva, gobernanza descentralizada y tokenización de activos de la economía real (RWA) bajo su propia identidad soberana."
    ),
  },
  {
    claimId: 'claim_hermes_growth_intelligence',
    category: 'FACT',
    disclosureClearance: 'PUBLIC',
    targetSurface: 'GLOBAL',
    canonicalAssertion: "Hermes es el sistema operativo cognitivo y de inteligencia de crecimiento de Pandora's Growth OS. Atiende a clientes, califica prospectos, interactúa por WhatsApp y Telegram, y opera bajo estrictas barreras criptográficas para evitar alucinaciones.",
    permittedPhrasings: [
      'inteligencia de crecimiento de Pandora',
      'sistema operativo cognitivo Hermes OS',
      'oficial de inteligencia de crecimiento',
      'infraestructura de agentes autónomos',
      'asistente cognitivo y sistema operativo Hermes OS',
    ],
    provenance: computeProvenance(
      'pandoras-hermes-core',
      "Hermes es el sistema operativo cognitivo y de inteligencia de crecimiento de Pandora's Growth OS. Atiende a clientes, califica prospectos, interactúa por WhatsApp y Telegram, y opera bajo estrictas barreras criptográficas para evitar alucinaciones."
    ),
  },
  {
    claimId: 'claim_pandoras_platform_capabilities',
    category: 'FACT',
    disclosureClearance: 'PUBLIC',
    targetSurface: 'GLOBAL',
    canonicalAssertion: "Pandora's Growth OS permite a empresas desplegar ecosistemas de agentes autónomos, gobernanza y tokenización de activos bajo su propia marca.",
    permittedPhrasings: [
      'plataforma de infraestructura para empresas autónomas',
      'tokenización de activos y gobernanza descentralizada',
      'soporte de marketing, tokenomics y activos inmobiliarios',
    ],
    provenance: computeProvenance(
      'pandoras-platform-capabilities',
      "Pandora's Growth OS permite a empresas desplegar ecosistemas de agentes autónomos, gobernanza y tokenización de activos bajo su propia marca."
    ),
  },
  {
    claimId: 'claim_app_pandoras_retail_portal',
    category: 'PRODUCT_BOUNDARY',
    disclosureClearance: 'PUBLIC',
    targetSurface: 'APP_PANDORAS',
    subArea: 'Estado del portal de acceso',
    canonicalAssertion: "app.pandoras.finance está reservado para el futuro portal/marketplace de acceso y sigue en preparación: no debe presentarse como activo ni prometer compras, portafolio o rendimientos. La landing activa de Pandora's es https://pandoras.finance/v3 y la captación vigente está en https://pandoras.finance/es/redes, con pre-acceso en https://pandoras.finance/es/pre.",
    permittedPhrasings: [
      'app.pandoras.finance está en preparación',
      'pre-acceso en pandoras.finance/es/pre',
      'landing activa pandoras.finance/v3',
      'captación en pandoras.finance/es/redes',
    ],
    provenance: computeProvenance(
      'app-pandoras-portal',
      "app.pandoras.finance está reservado para el futuro portal/marketplace de acceso y sigue en preparación: no debe presentarse como activo ni prometer compras, portafolio o rendimientos. La landing activa de Pandora's es https://pandoras.finance/v3 y la captación vigente está en https://pandoras.finance/es/redes, con pre-acceso en https://pandoras.finance/es/pre."
    ),
  },
  {
    claimId: 'claim_pandoras_landings_and_funnels',
    category: 'FACT',
    disclosureClearance: 'PUBLIC',
    targetSurface: 'GLOBAL',
    subArea: 'Landings, captación y flujos',
    canonicalAssertion: "Las landings vigentes de Pandora's son https://pandoras.finance/v3 y https://pandoras.finance/es/redes (con /es/redes/proyectos para proyectos, pymes y empresas, y /es/redes/invertir para inversionistas y participantes). Ambas capturan con consentimiento y registran el lead en el CRM del tenant pandoras; el seguimiento por correo usa pandoras_saas (Hermes/Growth), pandoras_rwa (RWA) y pandoras_invest (invertir/participar). El pre-acceso a la app está en https://pandoras.finance/es/pre. Las landings antiguas (/start, /founders, /utility-protocol, /protocol, /protocol-story, /apply, /whitepaper/apply, /growth-os, /revenue-closer) están retiradas y redirigen.",
    permittedPhrasings: [
      'landing activa pandoras.finance/v3',
      'captación en /es/redes/proyectos y /es/redes/invertir',
      'pre-acceso en /es/pre',
      'seguimiento por correo con pandoras_saas, pandoras_rwa y pandoras_invest',
      'landings antiguas retiradas',
    ],
    provenance: computeProvenance(
      'pandoras-landings-funnels',
      "Las landings vigentes de Pandora's son https://pandoras.finance/v3 y https://pandoras.finance/es/redes (con /es/redes/proyectos para proyectos, pymes y empresas, y /es/redes/invertir para inversionistas y participantes). Ambas capturan con consentimiento y registran el lead en el CRM del tenant pandoras; el seguimiento por correo usa pandoras_saas (Hermes/Growth), pandoras_rwa (RWA) y pandoras_invest (invertir/participar). El pre-acceso a la app está en https://pandoras.finance/es/pre. Las landings antiguas (/start, /founders, /utility-protocol, /protocol, /protocol-story, /apply, /whitepaper/apply, /growth-os, /revenue-closer) están retiradas y redirigen."
    ),
  },

  // ===========================================================================
  // 2. TENANT_RESTRICTED TIER (Tenants, Collaborators, Operators & Admins)
  // ===========================================================================
  {
    claimId: 'claim_dash_pandoras_nexus_overview',
    category: 'FACT',
    disclosureClearance: 'TENANT_RESTRICTED',
    targetSurface: 'DASH_PANDORAS',
    canonicalAssertion: "dash.pandoras.finance (Nexus Command Center) es la estación central de mando para empresas asociadas y colaboradores. Articula 3 verticales: 1) Core Protocol & Deal Rooms, 2) Growth OS & Developer Hub, y 3) Data Room Institucional & Academia.",
    permittedPhrasings: [
      'panel de control Nexus en dash.pandoras.finance',
      'estación de mando Nexus con sus 3 verticales operativas',
      'portal de operaciones y gobernanza para proyectos y equipos',
    ],
    provenance: computeProvenance(
      'dash-pandoras-nexus-overview',
      "dash.pandoras.finance (Nexus Command Center) es la estación central de mando para empresas asociadas y colaboradores. Articula 3 verticales: 1) Core Protocol & Deal Rooms, 2) Growth OS & Developer Hub, y 3) Data Room Institucional & Academia."
    ),
  },
  {
    claimId: 'claim_vertical_core_protocol_deal_rooms',
    category: 'FACT',
    disclosureClearance: 'TENANT_RESTRICTED',
    targetSurface: 'DASH_PANDORAS',
    subArea: 'Core Protocol (/nexus/rooms)',
    canonicalAssertion: "La vertical de Core Protocol y Deal Rooms (/nexus/rooms) permite crear, revisar y notarizar propuestas, acuerdos bilaterales, NDAs y contratos. Cada documento firmado genera un digest SHA-256 inmutable vinculado a la bóveda Sovereign K25 en IPFS.",
    permittedPhrasings: [
      'Deal Rooms y contratos notarizados en /nexus/rooms',
      'títulos notarizados y acuerdos con anclaje IPFS',
      'ejecución soberana de acuerdos bilaterales con firma SHA-256',
      'gestión jerárquica de propuestas, acuerdos y enmiendas',
      'emisión y custodia de títulos notarizados en IPFS',
    ],
    provenance: computeProvenance(
      'nexus-deal-rooms',
      "La vertical de Core Protocol y Deal Rooms (/nexus/rooms) permite crear, revisar y notarizar propuestas, acuerdos bilaterales, NDAs y contratos. Cada documento firmado genera un digest SHA-256 inmutable vinculado a la bóveda Sovereign K25 en IPFS."
    ),
  },
  {
    claimId: 'claim_vertical_growth_mesh_dev_hub',
    category: 'FACT',
    disclosureClearance: 'TENANT_RESTRICTED',
    targetSurface: 'DASH_PANDORAS',
    subArea: 'Growth OS & Channel Mesh (/nexus/developers)',
    canonicalAssertion: "La vertical de Growth OS y Developer Hub (/nexus/developers) coordina el Hermes Channel Mesh (WhatsApp vía Meta Graph API (HQ) y SMS vía SignalWire (Tenants), Telegram y Discord HITL) y expone el SDK A2A para interconectar agentes externos mediante autenticación HMAC L1 y firmas EIP-191 L2.",
    permittedPhrasings: [
      'Developer Hub y SDK A2A en /nexus/developers',
      'Hermes Channel Mesh para WhatsApp, Telegram y Discord',
      'mensajería segura de agente a agente (A2A)',
    ],
    provenance: computeProvenance(
      'nexus-growth-mesh',
      "La vertical de Growth OS y Developer Hub (/nexus/developers) coordina el Hermes Channel Mesh (WhatsApp vía Meta Graph API (HQ) y SMS vía SignalWire (Tenants), Telegram y Discord HITL) y expone el SDK A2A para interconectar agentes externos mediante autenticación HMAC L1 y firmas EIP-191 L2."
    ),
  },
  {
    claimId: 'claim_vertical_resources_data_room_academy',
    category: 'FACT',
    disclosureClearance: 'TENANT_RESTRICTED',
    targetSurface: 'DASH_PANDORAS',
    subArea: 'Data Room & Academia (academy.pandoras.finance)',
    canonicalAssertion: "La vertical de Data Room Institucional y Academia (academy.pandoras.finance) aloja los libros fundacionales, whitepapers, contratos modelo y el Knowledge Graph interactivo para la debida diligencia (due diligence) y certificación de operadores del protocolo.",
    permittedPhrasings: [
      'Data Room Institucional y Academia en academy.pandoras.finance',
      'Knowledge Graph interactivo y manuales de certificación',
      'repositorio documental para due diligence y libros rectores',
    ],
    provenance: computeProvenance(
      'nexus-academy-data-room',
      "La vertical de Data Room Institucional y Academia (academy.pandoras.finance) aloja los libros fundacionales, whitepapers, contratos modelo y el Knowledge Graph interactivo para la debida diligencia (due diligence) y certificación de operadores del protocolo."
    ),
  },
  {
    claimId: 'claim_academy_role_certifications',
    category: 'PRODUCT_BOUNDARY',
    disclosureClearance: 'TENANT_RESTRICTED',
    targetSurface: 'DASH_PANDORAS',
    subArea: 'Academy Certifications',
    canonicalAssertion: "Las rutas de certificación oficiales en Academy por rol son: SUPER_ADMIN -> Sovereign Architecture & Gov; ADMIN -> COO / Operations Director; OPERATOR -> Protocol Operator & Deal Room; MARKETING -> CMO / Growth Executive; VIEWER -> Ecosystem Observer. Hermes debe recomendar activamente estos cursos según el rol del interlocutor.",
    permittedPhrasings: [
      'curso recomendado según tu rol',
      'certificación de Academy para Operadores o Admins',
      'tu ruta de aprendizaje en Pandora\'s Academy'
    ],
    provenance: computeProvenance(
      'academy-certifications-roles',
      "Las rutas de certificación oficiales en Academy por rol son: SUPER_ADMIN -> Sovereign Architecture & Gov; ADMIN -> COO / Operations Director; OPERATOR -> Protocol Operator & Deal Room; MARKETING -> CMO / Growth Executive; VIEWER -> Ecosystem Observer."
    )
  },
  {
    claimId: 'claim_tma_pandoras_transaction_plane',
    category: 'FACT',
    disclosureClearance: 'TENANT_RESTRICTED',
    targetSurface: 'TMA_PANDORAS',
    canonicalAssertion: "La Telegram Mini App de Pandora's (pandoras-telegram-app) actúa como el Interactive Transaction Plane del protocolo. Permite a los usuarios consultar Claim Contracts, explorar oportunidades fraccionadas en Web3 y visualizar recibos notarizados en IPFS directamente desde Telegram.",
    permittedPhrasings: [
      "Telegram Mini App de Pandora's (TMA)",
      'Interactive Transaction Plane para transacciones Web3 en Telegram',
      'exploración móvil de oportunidades y recibos notarizados',
    ],
    provenance: computeProvenance(
      'tma-pandoras-plane',
      "La Telegram Mini App de Pandora's (pandoras-telegram-app) actúa como el Interactive Transaction Plane del protocolo. Permite a los usuarios consultar Claim Contracts, explorar oportunidades fraccionadas en Web3 y visualizar recibos notarizados en IPFS directamente desde Telegram."
    ),
  },
  {
    claimId: 'claim_tma_hermes_assistant_plane',
    category: 'FACT',
    disclosureClearance: 'TENANT_RESTRICTED',
    targetSurface: 'TMA_HERMES',
    canonicalAssertion: "La Telegram Mini App de Hermes es el asistente personal interactivo de productividad y concierge para operadores y usuarios, ofreciendo acceso rápido al estado de tareas, resúmenes operativos y soporte contextual.",
    permittedPhrasings: [
      'Telegram Mini App de Hermes',
      'concierge y asistente interactivo en Telegram',
      'interfaz móvil de productividad asistida por Hermes',
    ],
    provenance: computeProvenance(
      'tma-hermes-plane',
      "La Telegram Mini App de Hermes es el asistente personal interactivo de productividad y concierge para operadores y usuarios, ofreciendo acceso rápido al estado de tareas, resúmenes operativos y soporte contextual."
    ),
  },

  // ===========================================================================
  // 3. INTERNAL_OPERATIONAL TIER (Internal Collaborators, Support & Ops)
  // ===========================================================================
  {
    claimId: 'claim_hitl_discord_escalation_protocol',
    category: 'FACT',
    disclosureClearance: 'INTERNAL_OPERATIONAL',
    targetSurface: 'DASH_PANDORAS',
    subArea: 'Support & Escalation Operations',
    canonicalAssertion: "El protocolo HITL (Human-in-the-Loop) en Discord permite a los colaboradores responder en vivo a clientes de WhatsApp o Telegram: 1) Unirse al servidor oficial, 2) Ejecutar !link-wallet para vincular Smart Wallet, 3) Responder dentro del hilo abierto por Hermes, 4) Escribir !resolver para devolver el control autónomo al bot.",
    permittedPhrasings: [
      'protocolo HITL de soporte en Discord (!link-wallet y !resolver)',
      'escalamiento bidireccional de clientes a hilos de Discord',
      'flujo de intervención humana supervisada',
    ],
    provenance: computeProvenance(
      'hitl-discord-protocol',
      "El protocolo HITL (Human-in-the-Loop) en Discord permite a los colaboradores responder en vivo a clientes de WhatsApp o Telegram: 1) Unirse al servidor oficial, 2) Ejecutar !link-wallet para vincular Smart Wallet, 3) Responder dentro del hilo abierto por Hermes, 4) Escribir !resolver para devolver el control autónomo al bot."
    ),
  },
  {
    claimId: 'claim_collaborator_rbac_management',
    category: 'FACT',
    disclosureClearance: 'INTERNAL_OPERATIONAL',
    targetSurface: 'DASH_PANDORAS',
    subArea: 'Access & Team Management (/nexus/settings)',
    canonicalAssertion: "La gestión de colaboradores se realiza en /nexus/settings pestaña 'Equipo'. Soporta roles RBAC (SUPER_ADMIN, ADMIN, OPERATOR, MARKETING, VIEWER), envío de invitaciones por Magic Link por email y WhatsApp, y acceso granular a los documentos del Data Room del colaborador.",
    permittedPhrasings: [
      'gestión de colaboradores y matriz RBAC en /nexus/settings',
      'invitación con Magic Link y onboarding automático por WhatsApp',
      'asignación de permisos por rol y Data Room de colaborador',
    ],
    provenance: computeProvenance(
      'collaborator-rbac-doctrine',
      "La gestión de colaboradores se realiza en /nexus/settings pestaña 'Equipo'. Soporta roles RBAC (SUPER_ADMIN, ADMIN, OPERATOR, MARKETING, VIEWER), envío de invitaciones por Magic Link por email y WhatsApp, y acceso granular a los documentos del Data Room del colaborador."
    ),
  },

  // ===========================================================================
  // 4. CONFIDENTIAL TIER (Super Administrators & Platform Governance)
  // ===========================================================================
  {
    claimId: 'claim_admin_pandoras_hq_governance',
    category: 'FACT',
    disclosureClearance: 'CONFIDENTIAL',
    targetSurface: 'ADMIN_PANDORAS',
    subArea: 'Platform Governance & HQ Engine',
    canonicalAssertion: "admin.pandoras.finance es la consola central de gobernanza de plataforma reservada para SUPER_ADMIN. Aloja el Hermes Command QA (/admin/hermes) para validación de prompts y auditoría vectorial, y el Billing Studio para monitoreo de instancias RunPod GPU, consumo de tokens y balances por tenant.",
    permittedPhrasings: [
      'consola central HQ en admin.pandoras.finance',
      'Hermes Command QA en /admin/hermes y Billing Studio',
      'monitoreo de infraestructura de cómputo GPU y cuotas de plataforma',
    ],
    provenance: computeProvenance(
      'admin-pandoras-hq',
      "admin.pandoras.finance es la consola central de gobernanza de plataforma reservada para SUPER_ADMIN. Aloja el Hermes Command QA (/admin/hermes) para validación de prompts y auditoría vectorial, y el Billing Studio para monitoreo de instancias RunPod GPU, consumo de tokens y balances por tenant."
    ),
  },
  {
    claimId: 'claim_sovereign_knowledge_vault',
    category: 'FACT',
    disclosureClearance: 'CONFIDENTIAL',
    targetSurface: 'GLOBAL',
    subArea: 'Cryptographic Storage Stack',
    canonicalAssertion: "Hermes OS custodia la información de cada proyecto mediante bóvedas soberanas en IPFS con cifrado de grado institucional y firmas EIP-712. El stack se compone de K25 (Envelope Vault AES-256-GCM), K26 (Anclaje forense de hash-chain) y K27 (Pinning resiliente multi-nodo con fail-closed en producción).",
    permittedPhrasings: [
      'bóvedas soberanas en IPFS',
      'cifrado institucional y firmas criptográficas',
      'cero alucinaciones respaldado por contratos de hechos',
      'stack de almacenamiento soberano K25, K26 y K27',
    ],
    provenance: computeProvenance(
      'pandoras-sovereign-vault',
      "Hermes OS custodia la información de cada proyecto mediante bóvedas soberanas en IPFS con cifrado de grado institucional y firmas EIP-712. El stack se compone de K25 (Envelope Vault AES-256-GCM), K26 (Anclaje forense de hash-chain) y K27 (Pinning resiliente multi-nodo con fail-closed en producción)."
    ),
  },

  // ===========================================================================
  // 5. DEAL PACKS — CELESTE BEACH RESIDENCES & SPA (PDR-63C2E9, TENANT_RESTRICTED)
  // ===========================================================================
  {
    claimId: 'claim_celeste_deal_identity_status',
    category: 'FACT',
    disclosureClearance: 'TENANT_RESTRICTED',
    targetSurface: 'DASH_PANDORAS',
    subArea: 'Deal Room PDR-63C2E9 · Celeste',
    canonicalAssertion: CELESTE_DEAL_IDENTITY_ASSERTION,
    permittedPhrasings: [
      'propuesta vigente PDR-63C2E9 v3.0',
      'Deal Room PDR-63C2E9',
      'PDR-63C2E9 está en DRAFT, sin firmar ni aceptado',
      'Annie es la nueva encargada comercial de Celeste',
      'Eduardo es el contacto principal de Celeste',
      'Celeste Beach Residences & Spa',
    ],
    provenance: computeProvenance('celeste-deal-identity', CELESTE_DEAL_IDENTITY_ASSERTION),
  },
  {
    claimId: 'claim_celeste_scope_boundaries',
    category: 'PRODUCT_BOUNDARY',
    disclosureClearance: 'TENANT_RESTRICTED',
    targetSurface: 'DASH_PANDORAS',
    subArea: 'Deal Room PDR-63C2E9 · Celeste',
    canonicalAssertion: CELESTE_SCOPE_BOUNDARIES_ASSERTION,
    permittedPhrasings: [
      'Celeste conserva marca, inventario, precio, cierre y relación con el comprador',
      "Pandora's diseña, implementa y opera la infraestructura comercial",
      'atención humana asistida y no 24/7',
      'no incluye operación hotelera, administración del inmueble, estructura legal/financiera, tokenización ni migración de sistemas',
      'la automatización de WhatsApp requiere validar número, verificación de Meta y plantillas',
      'coordinación de solicitudes de Estancia Discovery',
    ],
    provenance: computeProvenance('celeste-scope-boundaries', CELESTE_SCOPE_BOUNDARIES_ASSERTION),
  },
  {
    claimId: 'claim_celeste_inventory_pricing',
    category: 'FACT',
    disclosureClearance: 'TENANT_RESTRICTED',
    targetSurface: 'DASH_PANDORAS',
    subArea: 'Deal Room PDR-63C2E9 · Celeste',
    canonicalAssertion: CELESTE_INVENTORY_PRICING_ASSERTION,
    permittedPhrasings: [
      '104 fracciones disponibles',
      'precios exactos por tipología',
      '2 recámaras ≈ USD 138,000',
      '3 recámaras ≈ USD 181,000',
      'ticket promedio USD 155,000',
      'inventario nominal ≈ USD 16.12M (no es venta ni ingreso)',
      'la disponibilidad de una unidad específica se confirma con Celeste',
    ],
    provenance: computeProvenance('celeste-inventory-pricing', CELESTE_INVENTORY_PRICING_ASSERTION),
  },
  {
    claimId: 'claim_celeste_investment_terms',
    category: 'FACT',
    disclosureClearance: 'TENANT_RESTRICTED',
    targetSurface: 'DASH_PANDORAS',
    subArea: 'Deal Room PDR-63C2E9 · Celeste',
    canonicalAssertion: CELESTE_INVESTMENT_TERMS_ASSERTION,
    permittedPhrasings: [
      'inversión de USD 7,900 por el primer ciclo de 90 días',
      'configuración inicial USD 2,500 + operación USD 1,800/mes × 3 meses = USD 7,900',
      'USD 7,900 (≈ USD 87/día)',
      'pauta aparte, USD 1,500–3,000/mes estimado',
      '4 piezas de contenido/mes, seguimiento y reporte semanal',
      'incentivo por ventas opcional y adicional con porcentaje abierto',
      'el porcentaje del incentivo está abierto',
    ],
    provenance: computeProvenance('celeste-investment-terms', CELESTE_INVESTMENT_TERMS_ASSERTION),
  },
  {
    claimId: 'claim_celeste_discovery_stay',
    category: 'FACT',
    disclosureClearance: 'TENANT_RESTRICTED',
    targetSurface: 'DASH_PANDORAS',
    subArea: 'Deal Room PDR-63C2E9 · Celeste',
    canonicalAssertion: CELESTE_DISCOVERY_STAY_ASSERTION,
    permittedPhrasings: [
      'Estancia Discovery cuesta USD 250/noche',
      'reglas de la "Estancia Discovery" (USD 250/noche)',
      'USD 250/noche, descontable del anticipo',
      'reglas de la Estancia Discovery pendientes de confirmar',
    ],
    provenance: computeProvenance('celeste-discovery-stay', CELESTE_DISCOVERY_STAY_ASSERTION),
  },
  {
    claimId: 'claim_celeste_guarantees_limits',
    category: 'PRODUCT_BOUNDARY',
    disclosureClearance: 'TENANT_RESTRICTED',
    targetSurface: 'DASH_PANDORAS',
    subArea: 'Deal Room PDR-63C2E9 · Celeste',
    canonicalAssertion: CELESTE_GUARANTEES_LIMITS_ASSERTION,
    permittedPhrasings: [
      'no se garantizan ventas, prospectos, visitas, rendimientos, plusvalía ni liquidez',
      'no garantizamos ventas',
      'se garantiza proceso, operación y medición con reporte semanal',
      'piloto de 90 días sin penalización por no renovar',
      'reporte final y entrega de activos',
      'los activos digitales quedan bajo control de Celeste',
    ],
    provenance: computeProvenance('celeste-guarantees-limits', CELESTE_GUARANTEES_LIMITS_ASSERTION),
  },
  {
    claimId: 'claim_celeste_pending_and_plan',
    category: 'FACT',
    disclosureClearance: 'TENANT_RESTRICTED',
    targetSurface: 'DASH_PANDORAS',
    subArea: 'Deal Room PDR-63C2E9 · Celeste',
    canonicalAssertion: CELESTE_PENDING_AND_PLAN_ASSERTION,
    permittedPhrasings: [
      'datos pendientes de confirmar con Celeste',
      'confirmación escrita de las 104 fracciones y precios por tipología',
      'anticipo y condiciones de pago; definición de venta cerrada',
      'presupuesto de pauta y accesos a cuentas publicitarias',
      'plan de 90 días: semana 1 diagnóstico y arquitectura',
      'semana 12 reporte final y entrega de activos',
      'gate de WhatsApp',
    ],
    provenance: computeProvenance('celeste-pending-plan', CELESTE_PENDING_AND_PLAN_ASSERTION),
  },
  {
    claimId: 'claim_celeste_third_party_curamoria',
    category: 'FACT',
    disclosureClearance: 'TENANT_RESTRICTED',
    targetSurface: 'DASH_PANDORAS',
    subArea: 'Deal Room PDR-63C2E9 · Celeste',
    canonicalAssertion: CELESTE_THIRD_PARTY_ASSERTION,
    permittedPhrasings: [
      'Posadas/Curamoria comercializa inventario no vendido con 8%',
      '8% de comisión a confirmar',
    ],
    provenance: computeProvenance('celeste-third-party-curamoria', CELESTE_THIRD_PARTY_ASSERTION),
  },
];

/**
 * Returns ecosystem doctrine claims filtered by the actor's clearance level.
 */
export function getEcosystemClaimsForClearance(clearance: KnowledgeDisclosureClearance = 'PUBLIC'): EcosystemDoctrineClaim[] {
  const clearanceRanking: Record<KnowledgeDisclosureClearance, number> = {
    PUBLIC: 1,
    TENANT_RESTRICTED: 2,
    INTERNAL_OPERATIONAL: 3,
    CONFIDENTIAL: 4,
    SECRET: 5,
  };

  const maxRank = clearanceRanking[clearance] ?? 1;
  return PANDORAS_ECOSYSTEM_CLAIMS.filter(c => (clearanceRanking[c.disclosureClearance] ?? 1) <= maxRank);
}
