import {
  pgTable,
  serial,
  text,
  varchar,
  timestamp,
  integer,
  decimal,
  jsonb,
  pgEnum,
  boolean,
  uniqueIndex,
  index,
  uuid,
  bigint,
  doublePrecision,
  primaryKey
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import { customType } from "drizzle-orm/pg-core";

/** `bytea` para archivos pequeños (POF). Drizzle no lo trae de fábrica. */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

export const projectStatusEnum = pgEnum("project_status", [
  "draft",        // Borrador: Proyecto incompleto guardado por el solicitante
  "pending",      // Pendiente: Aplicación completa, esperando revisión
  "active_client", // Cliente Activo: Pagó Tier 1, fase de análisis
  "approved",     // Aprobado: Aprobado por admin, listo para ir live
  "live",         // Live: Activo y aceptando inversiones
  "completed",    // Completed: Financiación completada exitosamente
  "incomplete",   // No completado: Denegado por información faltante
  "rejected",     // Denegado: Rechazado definitivamente después de revisión
]);

export const deploymentJobStatusEnum = pgEnum("deployment_job_status", [
  "pending",
  "processing",
  "completed",
  "failed"
]);

// --- PROTOCOL KERNEL ENUMS ---

export const protocolLifecycleEnum = pgEnum("protocol_lifecycle", [
  "QUEUED",
  "VALIDATING",
  "FAILED_VALIDATE",
  "VALIDATED",
  "PREPARING",
  "DEPLOYING_INFRASTRUCTURE",
  "FAILED_INFRASTRUCTURE",
  "INFRASTRUCTURE_DEPLOYED",
  "MINTING_TOKENS",
  "FAILED_MINT",
  "MINT_COMPLETED",
  "TRANSFERRING_OWNERSHIP",
  "FAILED_OWNERSHIP",
  "FINALIZED",
  "UNRECOVERABLE"
]);

export const blockchainEnvironmentEnum = pgEnum("blockchain_environment", [
  "BASE_MAINNET",
  "BASE_SEPOLIA",
  "ETHEREUM",
  "POLYGON",
  "LOCAL"
]);

export const protocolCapabilityEnum = pgEnum("protocol_capability", [
  "IDENTITY",
  "MEMBERSHIP",
  "MARKETPLACE",
  "MORTGAGE",
  "LENDING",
  "DAO",
  "BRIDGE",
  "RENTAL",
  "GOVERNANCE",
  "VOTING",
  "TREASURY",
  "REFERRAL",
  "ANALYTICS",
  "AI"
]);

export const auditActorEnum = pgEnum("audit_actor", [
  "Founder",
  "Worker",
  "Cron",
  "API",
  "Railway",
  "Admin"
]);

export const marketPhaseEnum = pgEnum("market_phase", ["funding", "ready", "defense"]);


export const tokenTypeEnum = pgEnum("token_type", [
  "erc20", // Token Fungible (ERC-20)
  "erc721", // NFT (ERC-721)
  "erc1155", // Híbrido (ERC-1155)
]);

export const leadAttributionTypeEnum = pgEnum("lead_attribution_type", [
  "exclusive",
  "shared"
]);

export const leadAttributionMethodEnum = pgEnum("lead_attribution_method", [
  "domain_match",
  "fingerprint_match",
  "email_match",
  "manual"
]);


export const yieldSourceEnum = pgEnum("yield_source", [
  "rental_income", // Rentas de Alquiler
  "capital_appreciation", // Plusvalía por Venta
  "dividends", // Dividendos de la Startup
  "royalties", // Regalías
  "other", // Otro
]);

export const administrators = pgTable("administrators", {
  id: serial("id").primaryKey(),
  walletAddress: varchar("wallet_address", { length: 42 }).notNull().unique(),
  alias: varchar("alias", { length: 100 }),
  role: varchar("role", { length: 50 }).default('admin').notNull(),
  addedBy: varchar("added_by", { length: 42 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  availability: jsonb("availability"),
  allowedDomains: jsonb("allowed_domains").default([]).notNull(),
  secretKey: varchar("secret_key", { length: 255 }),
  discordWebhookUrl: text("discord_webhook_url"),
});

// ── Single Source of Truth: Genesis / Waitlist Access Requests ───────────────
// Populated from: /v2/waitlist (nextjs), /access (dashboard), or any future surface.
export const accessRequests = pgTable("access_requests", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull(),
  walletAddress: varchar("wallet_address", { length: 100 }),         // Optional on signup
  intent: varchar("intent", { length: 100 }),                         // "capital" | "deals" | "genesis" | ...
  source: varchar("source", { length: 100 }).default("landing_v2"),   // Which surface submitted
  status: varchar("status", { length: 50 }).default("pending"),        // pending | approved | rejected
  score: integer("score").default(50).notNull(),                       // ✅ Selection Score (0-100)
  eligibleAt: timestamp("eligible_at"),                              // ✅ Perceived Selection Delay
  reviewedAt: timestamp("reviewed_at"),
  reviewedBy: varchar("reviewed_by", { length: 42 }),                  // Admin wallet
  metadata: jsonb("metadata"),                                          // utm, referrer, etc.
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Tabla users existente en la base de datos
export const users = pgTable("users", {
  id: varchar("id", { length: 255 }).primaryKey(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 255 }).unique(),
  image: text("image"),
  walletAddress: varchar("walletAddress", { length: 42 }).unique(), // LEGACY CASE: matched from DB introspection
  telegramId: varchar("telegram_id", { length: 255 }).unique(), // SNAKE_CASE: confirmed from introspection
  status: varchar("status", { length: 20 }).default('ACTIVE').notNull(),
  role: varchar("role", { length: 32 }).default('user').notNull(),
  // capabilities: jsonb("capabilities").$type<Record<string, boolean>>().default({}), // REMOVED: does not exist in production DB
  hasPandorasKey: boolean("hasPandorasKey").default(false).notNull(), // LEGACY CASE

  // KYC Related Fields (CamelCase legacy)
  kycLevel: varchar("kycLevel", { length: 20 }).default('basic').notNull(),
  kycCompleted: boolean("kycCompleted").default(false).notNull(),
  kycData: jsonb("kycData"),

  // Telegram Standalone Identity support (Snake Case for newer fields)
  telegramUsername: varchar("telegram_username", { length: 255 }),
  telegramLanguage: varchar("telegram_language", { length: 10 }),
  telegramJoinedAt: timestamp("telegram_joined_at"),
  username: varchar("username", { length: 255 }),
  firstName: varchar("first_name", { length: 255 }),
  lastName: varchar("last_name", { length: 255 }),
  isFrozen: boolean("is_frozen").default(false).notNull(),
  acquisitionSource: varchar("acquisition_source", { length: 255 }),
  referrerCoreUserId: varchar("referrer_core_user_id", { length: 255 }),
  lastHarvestAt: timestamp("last_harvest_at"),
  tags: jsonb("tags").default([]),
  discordWebhookUrl: text("discord_webhook_url"), // Added for HITL Operator personalized webhooks

  // Stats (CamelCase legacy)
  connectionCount: integer("connectionCount").default(1).notNull(),
  lastConnectionAt: timestamp("lastConnectionAt").defaultNow(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().notNull(),

  // --- ACCESS RELEASE MANAGEMENT (GENESIS STRATEGY) ---
  accessCohort: varchar("access_cohort", { length: 50 }).default('public'), // beta, public
  benefitsTier: varchar("benefits_tier", { length: 50 }).default('standard'), // genesis, standard
  accessGrantedAt: timestamp("access_granted_at"),
  walletVerified: boolean("wallet_verified").default(false).notNull(),
  ritualCompletedAt: timestamp("ritual_completed_at"),
});

/**
 * organizations — capa de agrupación de tenants (estilo Stripe): una persona
 * (email) puede pertenecer a una o varias organizaciones y cada organización
 * agrupa uno o varios `projects` (tenants) sin mezclar sus UUID/slugs.
 */
export const organizations = pgTable("organizations", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  slug: varchar("slug", { length: 120 }).notNull().unique(),
  ownerEmail: varchar("owner_email", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type Organization = typeof organizations.$inferSelect;

export const organizationMembers = pgTable("organization_members", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  email: varchar("email", { length: 255 }).notNull(),
  role: varchar("role", { length: 32 }).notNull().default("owner"),
  status: varchar("status", { length: 20 }).notNull().default("ACTIVE"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  orgEmailUnique: uniqueIndex("organization_members_org_email_idx").on(t.organizationId, t.email),
  emailIdx: index("organization_members_email_idx").on(t.email),
}));

export type OrganizationMember = typeof organizationMembers.$inferSelect;

export const organizationProjects = pgTable("organization_projects", {
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.organizationId, t.projectId] }),
  projectIdx: index("organization_projects_project_idx").on(t.projectId),
}));

export type OrganizationProject = typeof organizationProjects.$inferSelect;

export const userIdentities = pgTable("user_identities", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id", { length: 255 }).notNull().references(() => users.id),
  provider: varchar("provider", { length: 50 }).notNull(), // 'telegram', 'google', 'apple'
  providerId: varchar("provider_id", { length: 255 }).notNull(),
  walletAddress: varchar("wallet_address", { length: 42 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

/**
 * push_devices — tokens de notificaciones push (Expo/APNs/FCM) por usuario Core.
 * El token es opaco y único; la autoridad es la sesión verificada del usuario.
 */
export const pushDevices = pgTable("push_devices", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: varchar("user_id", { length: 255 }).notNull().references(() => users.id, { onDelete: "cascade" }),
  walletAddress: varchar("wallet_address", { length: 42 }).notNull(),
  platform: varchar("platform", { length: 20 }).notNull().default("ios"),
  token: text("token").notNull().unique(),
  deviceId: varchar("device_id", { length: 255 }),
  appVersion: varchar("app_version", { length: 50 }),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  userIdx: index("push_devices_user_idx").on(t.userId),
  walletIdx: index("push_devices_wallet_idx").on(t.walletAddress),
}));

export type PushDevice = typeof pushDevices.$inferSelect;

/**
 * user_notifications — bandeja in-app por usuario Core (Agora/Pandora's).
 * Cada fila es la fuente de verdad de la notificación; el push se deriva de
 * la misma fila respetando preferencias. `dedupe_key` es idempotente por usuario.
 */
export const userNotifications = pgTable("user_notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: varchar("user_id", { length: 255 }).notNull().references(() => users.id, { onDelete: "cascade" }),
  walletAddress: varchar("wallet_address", { length: 42 }).notNull(),
  category: varchar("category", { length: 32 }).notNull(),
  type: varchar("type", { length: 64 }).notNull(),
  title: varchar("title", { length: 160 }).notNull(),
  body: text("body").notNull(),
  deepLink: varchar("deep_link", { length: 500 }),
  data: jsonb("data").$type<Record<string, unknown>>().default({}).notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  dedupeKey: varchar("dedupe_key", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  userCreatedIdx: index("user_notifications_user_created_idx").on(t.userId, t.createdAt),
  userUnreadIdx: index("user_notifications_user_unread_idx").on(t.userId, t.readAt),
  userDedupeIdx: uniqueIndex("user_notifications_user_dedupe_idx").on(t.userId, t.dedupeKey),
}));

export type UserNotification = typeof userNotifications.$inferSelect;

export const verifiedIdentities = pgTable("verified_identities", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: varchar("user_id", { length: 255 }).notNull().references(() => users.id),
  provider: varchar("provider", { length: 50 }).notNull(), // 'whatsapp', 'telegram', 'wallet', 'email'
  externalId: varchar("external_id", { length: 255 }).notNull(),
  verificationMethod: varchar("verification_method", { length: 50 }), // 'otp', 'signature', 'oauth'
  verifiedAt: timestamp("verified_at").defaultNow().notNull(),
  status: varchar("status", { length: 20 }).default('ACTIVE').notNull(),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(), // sid
  userId: varchar("user_id", { length: 255 }).notNull().references(() => users.id),
  scope: varchar("scope", { length: 20 }).notNull(), // 'web' | 'telegram'
  ip: varchar("ip", { length: 45 }),
  userAgent: text("user_agent"),
  issuedAt: timestamp("issued_at").defaultNow().notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  revokedAt: timestamp("revoked_at"),
  revokedReason: varchar("revoked_reason", { length: 100 }),
});

export const accountRecoveryTokens = pgTable("account_recovery_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: varchar("user_id", { length: 255 }).notNull().references(() => users.id),
  tokenHash: varchar("token_hash", { length: 255 }).notNull(),
  scope: varchar("scope", { length: 20 }).default('recovery').notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const securityEvents = pgTable("security_events", {
  id: serial("id").primaryKey(),
  userId: varchar("user_id", { length: 255 }).references(() => users.id),
  type: varchar("type", { length: 50 }).notNull(), // LOGIN, REVOKE, RECOVERY, LINK, UNLINK, FREEZE
  metadata: jsonb("metadata"),
  ip: varchar("ip", { length: 45 }),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const businessCategoryEnum = pgEnum("business_category", [
  "residential_real_estate", // Bienes Raíces Residenciales
  "commercial_real_estate", // Bienes Raíces Comerciales
  "tech_startup", // Tech Startup
  "renewable_energy", // Energías Renovables
  "art_collectibles", // Arte y Coleccionables
  "intellectual_property", // Propiedad Intelectual
  "defi", // DeFi (Finanzas Descentralizadas)
  "gaming", // Gaming y NFTs de Juegos
  "metaverse", // Metaverso y Real Estate Virtual
  "music_audio", // Música y NFTs de Audio
  "sports_fan_tokens", // Deportes y Fan Tokens
  "education", // Educación y Aprendizaje
  "healthcare", // Salud y Biotecnología
  "supply_chain", // Cadena de Suministro
  "infrastructure", // Infraestructura y DAO Tools
  "social_networks", // Redes Sociales Web3
  "carbon_credits", // Créditos de Carbono
  "insurance", // Seguros Paramétricos
  "prediction_markets", // Mercados de Predicción
  "other", // Otro
]);

export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().unique().defaultRandom(),
  isSimulationMode: boolean("is_simulation_mode"), // True for new tenants, false for prod
  assignedAdminId: integer("assigned_admin_id").references(() => administrators.id), // Link a Account Manager


  // Sección 1: Identidad del Proyecto
  title: varchar("title", { length: 256 }).notNull(),
  slug: varchar("slug", { length: 256 }).notNull().unique(),
  logoUrl: text("logo_url"),
  coverPhotoUrl: text("cover_photo_url"),
  tagline: varchar("tagline", { length: 140 }), // Descripción corta
  description: text("description").notNull(), // Descripción larga
  businessCategory: businessCategoryEnum("business_category").default("other"), // Categoría de negocio
  videoPitch: varchar("video_pitch", { length: 512 }), // Enlace video pitch

  // Sección 2: Enlaces Externos y Comunidad
  website: varchar("website", { length: 512 }),
  whitepaperUrl: varchar("whitepaper_url", { length: 512 }), // Prospecto de inversión
  twitterUrl: varchar("twitter_url", { length: 512 }),
  discordUrl: varchar("discord_url", { length: 512 }),
  discordWebhookUrl: text("discord_webhook_url"), // Webhook para alertas de Growth OS (Phase 1.5)
  telegramUrl: varchar("telegram_url", { length: 512 }),
  whatsappPhone: varchar("whatsapp_phone", { length: 50 }),
  linkedinUrl: varchar("linkedin_url", { length: 512 }),

  // Sección 3: Detalles de la Oferta (Tokenomics)
  targetAmount: decimal("target_amount", { precision: 18, scale: 2 }).notNull().default("0.00"),
  totalValuationUsd: decimal("total_valuation_usd", { precision: 18, scale: 2 }), // Valuación total
  tokenType: tokenTypeEnum("token_type").default("erc20"),
  totalTokens: integer("total_tokens"), // Supply total
  tokensOffered: integer("tokens_offered"), // Tokens en esta venta
  tokenPriceUsd: decimal("token_price_usd", { precision: 18, scale: 6 }), // Precio por token
  estimatedApy: varchar("estimated_apy", { length: 50 }), // APY ofertado
  yieldSource: yieldSourceEnum("yield_source").default("other"),
  lockupPeriod: varchar("lockup_period", { length: 100 }), // Periodo de lock-up
  fundUsage: text("fund_usage"), // Destino de los fondos

  // Sección 3.1: Estructura de Recompensa Recurrente
  recurringRewards: text("recurring_rewards"), // Descripción de recompensas recurrentes
  stakingRewardsEnabled: boolean("staking_rewards_enabled").default(false),
  stakingRewardsDetails: text("staking_rewards_details"),
  revenueSharingEnabled: boolean("revenue_sharing_enabled").default(false),
  revenueSharingDetails: text("revenue_sharing_details"),
  workToEarnEnabled: boolean("work_to_earn_enabled").default(false),
  workToEarnDetails: text("work_to_earn_details"),
  tieredAccessEnabled: boolean("tiered_access_enabled").default(false),
  tieredAccessDetails: text("tiered_access_details"),
  discountedFeesEnabled: boolean("discounted_fees_enabled").default(false),
  discountedFeesDetails: text("discounted_fees_details"),

  // Sección 4: Equipo y Transparencia
  teamMembers: jsonb("team_members"), // Array de {name, position, linkedin}
  advisors: jsonb("advisors"), // Array de asesores
  tokenDistribution: jsonb("token_distribution"), // Distribución % tokens
  contractAddress: varchar("contract_address", { length: 42 }), // Dirección contrato
  treasuryAddress: varchar("treasury_address", { length: 42 }), // Tesorería

  // Sección 4.1: SCaaS Architecture (W2E Contracts)
  licenseContractAddress: varchar("license_contract_address", { length: 42 }),
  utilityContractAddress: varchar("utility_contract_address", { length: 42 }),
  loomContractAddress: varchar("loom_contract_address", { length: 42 }),
  governorContractAddress: varchar("governor_contract_address", { length: 42 }),
  registryContractAddress: varchar("registry_contract_address", { length: 42 }), // V2
  artifacts: jsonb("artifacts").default([]), // V2: Array of {type, address}
  protocolVersion: integer("protocol_version").default(1), // V1 = Legacy, V2 = Modular
  chainId: integer("chain_id"),
  deploymentStatus: varchar("deployment_status", { length: 50 }).default('pending'),
  w2eConfig: jsonb("w2e_config").default({}),
  pageLayoutType: varchar("page_layout_type", { length: 50 }), // access, identity, membership, coupon, reputation, yield

  // Sección 5: Seguridad y Auditoría
  legalStatus: text("legal_status"), // Estatus legal del activo
  valuationDocumentUrl: text("valuation_document_url"),
  fiduciaryEntity: varchar("fiduciary_entity", { length: 256 }),
  dueDiligenceReportUrl: text("due_diligence_report_url"),

  // Sección 6: Parámetros del Token
  isMintable: boolean("is_mintable").default(false),
  isMutable: boolean("is_mutable").default(false),
  updateAuthorityAddress: varchar("update_authority_address", { length: 42 }),

  // Sección 7: Contacto del Solicitante (Interno)
  applicantName: varchar("applicant_name", { length: 256 }),
  applicantPosition: varchar("applicant_position", { length: 256 }),
  applicantEmail: varchar("applicant_email", { length: 256 }),
  applicantPhone: varchar("applicant_phone", { length: 50 }),
  applicantWalletAddress: varchar("applicant_wallet_address", { length: 42 }),
  verificationAgreement: boolean("verification_agreement").default(false),

  // Campos adicionales
  integrationDetails: text("integration_details"), // Detalles de integraciones
  legalEntityHelp: boolean("legal_entity_help").default(false), // Necesita ayuda con entidad legal

  // --- NUEVOS CAMPOS DE ESTRATEGIA Y MECÁNICA (CONVERSATIONAL FORM) ---
  protoclMecanism: text("protocl_mecanism"),
  artefactUtility: text("artefact_utility"),
  worktoearnMecanism: text("worktoearn_mecanism"),
  monetizationModel: text("monetization_model"),
  adquireStrategy: text("adquire_strategy"),
  mitigationPlan: text("mitigation_plan"),

  // Campos existentes (mantener compatibilidad)
  imageUrl: text("image_url"),
  socials: jsonb("socials"), // Mantener para compatibilidad
  raisedAmount: decimal("raised_amount", { precision: 18, scale: 2 }).default("0.00"),
  returnsPaid: decimal("returns_paid", { precision: 18, scale: 2 }).default("0.00"),
  // Deployment & Contracts (Refs above)
  votingContractAddress: varchar("voting_contract_address", { length: 42 }), // For On-Chain Governance
  allowanceControllerAddress: varchar("allowance_controller_address", { length: 42 }), // Per-project AllowanceController for daily-limited withdrawals


  // --- AJUSTE 2: Estado por defecto corregido a 'draft' ---
  status: projectStatusEnum("status").default("draft").notNull(),

  // Campos para featured projects
  featured: boolean("featured").default(false).notNull(),
  featuredButtonText: varchar("featured_button_text", { length: 100 }).default("Dime más"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),

  // Pricing & Access Metadata
  accessType: varchar("access_type", { length: 20 }).default('free'), // free, license, gated, premium
  price: decimal("price", { precision: 18, scale: 6 }).default("0.000000"),
  allowedDomains: jsonb("allowed_domains").default([]).notNull(), // URLs permitidas para el widget
  isDeleted: boolean("is_deleted").default(false).notNull(),
  legalConfig: jsonb("legal_config").default({}).notNull(), // V3: Legal agreement templates & NOM-151 config
  extraConfig: jsonb("extra_config").default({}).notNull(), // V4: Resource Hub, Sovereign Calendar, Event Engine config
  tenantRuntimeConfig: jsonb("tenant_runtime_config"), // V4.2: Hermes Runtime Manifest overrides
  identityPack: jsonb("identity_pack"), // Phase 5: Dynamic Tenant Identity (Soul/Brand)
  policyPack: jsonb("policy_pack"), // Phase 5: Dynamic Tenant Policies

  // Commission Config
  ambassadorCommissionRate: decimal("ambassador_commission_rate", { precision: 5, scale: 2 }).default("4.00"), // % Gestor
  managerCommissionRate: decimal("manager_commission_rate", { precision: 5, scale: 2 }).default("3.00"), // % PSM
  // Tenant Lifecycle & Trial Experience (Gate 1)
  tenantType: varchar("tenant_type", { length: 32 }).default("PRODUCTION").notNull(), // 'PRODUCTION' | 'SANDBOX' | 'TRIAL'
  trialTier: varchar("trial_tier", { length: 32 }).default("SOFTWARE_ONLY"), // 'SOFTWARE_ONLY' | 'MEDIA_ENABLED' | 'FOUNDER'
  trialStartedAt: timestamp("trial_started_at", { withTimezone: true }),
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
  trialStatus: varchar("trial_status", { length: 32 }).default("ACTIVE"), // 'ACTIVE' | 'EXPIRED' | 'CONVERTED'
// }, (table) => ({
//   slugIndex: index("project_slug_index").on(table.slug),
//   isDeletedIndex: index("project_is_deleted_index").on(table.isDeleted),
//   tenantTypeIndex: index("project_tenant_type_idx").on(table.tenantType),
//   trialEndsAtIndex: index("project_trial_ends_at_idx").on(table.trialEndsAt),
// }));
});

// --- PHASE 5: DYNAMIC TENANT KNOWLEDGE ---
export const knowledgeSources = pgTable("knowledge_sources", {
  id: varchar("id", { length: 256 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 256 }).notNull().references(() => projects.slug, { onDelete: 'cascade' }),
  title: varchar("title", { length: 256 }).notNull(),
  type: varchar("type", { length: 50 }).notNull(), // 'DOCUMENT', 'URL', 'FAQ', 'BUSINESS_INFO', 'BUSINESS_RULE'
  status: varchar("status", { length: 50 }).notNull(), // 'CREATED', 'PROCESSING', 'READY', 'FAILED'
  activeVersionId: varchar("active_version_id", { length: 256 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
  lastProcessedAt: timestamp("last_processed_at"),
  errorCode: varchar("error_code", { length: 100 }),
  errorMessage: text("error_message")
}, (table) => ({
  tenantIndex: index("knowledge_source_tenant_idx").on(table.tenantId),
}));

export const knowledgeSourceVersions = pgTable("knowledge_source_versions", {
  id: varchar("id", { length: 256 }).primaryKey(),
  sourceId: varchar("source_id", { length: 256 }).notNull().references(() => knowledgeSources.id, { onDelete: 'cascade' }),
  tenantId: varchar("tenant_id", { length: 256 }).notNull().references(() => projects.slug, { onDelete: 'cascade' }),
  version: integer("version").notNull(),
  content: text("content").notNull(),
  status: varchar("status", { length: 50 }).notNull(), // 'CREATED', 'PROCESSING', 'INDEXED', 'READY', 'FAILED'
  chunkCount: integer("chunk_count").default(0).notNull(),
  createdBy: varchar("created_by", { length: 256 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  processedAt: timestamp("processed_at"),
  errorCode: varchar("error_code", { length: 100 }),
  errorMessage: text("error_message")
}, (table) => ({
  sourceIndex: index("knowledge_version_source_idx").on(table.sourceId),
  tenantIndex: index("knowledge_version_tenant_idx").on(table.tenantId),
  sourceVersionUnique: uniqueIndex("knowledge_version_unique_idx").on(table.sourceId, table.version),
}));

export const knowledgeChunks = pgTable("knowledge_chunks", {
  id: serial("id").primaryKey(),
  tenantId: varchar("tenant_id", { length: 256 }).notNull().references(() => projects.slug, { onDelete: 'cascade' }),
  sourceId: varchar("source_id", { length: 256 }).notNull(),
  sourceVersionId: varchar("source_version_id", { length: 256 }),

  content: text("content").notNull(),
  embedding: jsonb("embedding"), // Store vector array. Using JSONB to avoid pgvector extension requirement during slice
  metadata: jsonb("metadata").default({}),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => ({
  tenantIndex: index("knowledge_tenant_idx").on(table.tenantId),
  sourceIndex: index("knowledge_source_idx").on(table.tenantId, table.sourceId),
}));

// Phase 6.4.2 — Persisted conversational onboarding state (per tenant).
// Replaces the in-memory Map so reloads / re-logins resume the exact stage.
export const portalOnboardingState = pgTable("portal_onboarding_state", {
  tenantId: varchar("tenant_id", { length: 256 }).primaryKey().references(() => projects.slug, { onDelete: 'cascade' }),
  stage: varchar("stage", { length: 50 }).notNull().default('BUSINESS_DISCOVERY'),
  messages: jsonb("messages").notNull().default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
});


// Gamification Enums
export const eventTypeEnum = pgEnum("event_type", [
  "project_application_submitted",
  "project_application_approved",
  "protocol_deployed",
  "sale_certified",
  "investment_made",
  "user_registered",
  "daily_login",
  "referral_made",
  "referral_joined",
  "referral_completed",
  "onboarding_tour_completed",
  "profile_completed",
  "community_post",
  "course_started",
  "course_completed",
  "quiz_passed",
  "streak_milestone",
  "beta_access",
  "feature_unlock",
  "milestone_reached",
  "dao_activated",
  "artifact_purchased",
  "staking_deposit",
  "proposal_vote",
  "rewards_claimed",
  "activity_completed",
  "forum_post",
  "access_card_acquired",
  "artifact_acquired",
  "achievement_unlocked"
]);

export const eventCategoryEnum = pgEnum("event_category", [
  "projects",
  "investments",
  "community",
  "learning",
  "daily",
  "special"
]);

export const pointsCategoryEnum = pgEnum("points_category", [
  "project_application",
  "investment",
  "daily_login",
  "community",
  "special_event"
]);

export const achievementTypeEnum = pgEnum("achievement_type", [
  "first_steps",
  "investor",
  "community_builder",
  "tokenization_expert",
  "early_adopter",
  "high_roller",
  "creator",
  "dao_pioneer",
  "artifact_collector",
  "defi_starter",
  "governor",
  "yield_hunter",
  "explorer",
  "projects",
  "investments",
  "community",
  "learning",
  "streaks",
  "special"
]);

export const rewardTypeEnum = pgEnum("reward_type", [
  "token_discount",
  "badge",
  "priority_access",
  "bonus_points",
  "nft"
]);

// Gamification Tables
export const gamificationProfiles = pgTable("gamification_profiles", {
  id: serial("id").primaryKey(),
  // --- AJUSTE 4: Referencia a User.id (corregido nombre de tabla) ---
  userId: varchar("user_id", { length: 255 }).notNull().unique().references(() => users.id),
  walletAddress: varchar("wallet_address", { length: 42 }).notNull(),

  // Points and Level System
  totalPoints: integer("total_points").default(0).notNull(),
  claimedPoints: integer("claimed_points").default(0).notNull(), // PBOX ya reclamados
  currentLevel: integer("current_level").default(1).notNull(),
  levelProgress: integer("level_progress").default(0).notNull(),
  pointsToNextLevel: integer("points_to_next_level").default(100).notNull(),

  // Project Statistics
  projectsApplied: integer("projects_applied").default(0).notNull(),
  projectsApproved: integer("projects_approved").default(0).notNull(),
  totalInvested: decimal("total_invested", { precision: 18, scale: 2 }).default("0.00").notNull(),

  // Community Statistics
  communityContributions: integer("community_contributions").default(0).notNull(),
  currentStreak: integer("current_streak").default(0).notNull(),
  longestStreak: integer("longest_streak").default(0).notNull(),
  totalActiveDays: integer("total_active_days").default(0).notNull(),
  referralsCount: integer("referrals_count").default(0).notNull(),

  // Social Features
  communityRank: integer("community_rank").default(0).notNull(),
  reputationScore: integer("reputation_score").default(0).notNull(),

  // Metadata
  lastActivityDate: timestamp("last_activity_date").defaultNow().notNull(),
  lastClaimedAt: timestamp("last_claimed_at"), // Tracking de rate limiting para claims
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// PBOX Claim Idempotency Table
export const pboxClaims = pgTable("pbox_claims", {
  id: uuid("id").primaryKey().defaultRandom(), // claimId
  userId: varchar("user_id", { length: 255 }).notNull().references(() => users.id),
  walletAddress: varchar("wallet_address", { length: 42 }).notNull(),
  amount: integer("amount").notNull(),
  status: varchar("status", { length: 20 }).default('PENDING').notNull(), // PENDING, SUBMITTING, CONFIRMED, FAILED
  txHash: varchar("tx_hash", { length: 66 }),
  error: text("error"),
  attempts: integer("attempts").notNull().default(0),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  source: varchar("source", { length: 40 }).default("core").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const gamificationEvents = pgTable("gamification_events", {
  id: serial("id").primaryKey(),
  // --- AJUSTE 4: Referencia a User.id (varchar para coincidir con estructura existente) ---
  userId: varchar("user_id", { length: 255 }).notNull().references(() => users.id),
  type: eventTypeEnum("type").notNull(),
  category: eventCategoryEnum("category").notNull(),
  points: integer("points").default(0).notNull(),

  // Context
  projectId: integer("project_id").references(() => projects.id),
  metadata: jsonb("metadata"),
  dedupId: varchar("dedup_id", { length: 255 }), // Prevent duplicate event processing

  // Timestamps
  createdAt: timestamp("created_at").defaultNow().notNull(),
  processedAt: timestamp("processed_at"),
}, (table) => ({
  dedupIndex: uniqueIndex("gamification_event_dedup_idx").on(table.dedupId),
  projectIndex: index("gamification_event_project_idx").on(table.projectId),
  userIndex: index("gamification_event_user_idx").on(table.userId),
}));

export const userPoints = pgTable("user_points", {
  id: serial("id").primaryKey(),
  // --- AJUSTE 4: Referencia a User.id (varchar para coincidir con estructura existente) ---
  userId: varchar("user_id", { length: 255 }).notNull().references(() => users.id),
  points: integer("points").notNull(),
  reason: text("reason").notNull(),
  category: pointsCategoryEnum("category").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const achievements = pgTable("achievements", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 50 }).unique(), // Added code for stable seeding
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description").notNull(),
  icon: varchar("icon", { length: 10 }).notNull(),
  type: achievementTypeEnum("type").notNull(),

  // Requirements
  requiredPoints: integer("required_points").default(0).notNull(),
  requiredLevel: integer("required_level").default(1).notNull(),
  requiredEvents: jsonb("required_events"), // Array of event types needed

  // Rewards
  pointsReward: integer("points_reward").default(0).notNull(),
  badgeUrl: text("badge_url"),

  // Status
  isActive: boolean("is_active").default(true).notNull(),
  isSecret: boolean("is_secret").default(false).notNull(),

  // Metadata
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userAchievements = pgTable("user_achievements", {
  id: serial("id").primaryKey(),
  // --- AJUSTE 4: Referencia a User.id (varchar para coincidir con estructura existente) ---
  userId: varchar("user_id", { length: 255 }).notNull().references(() => users.id),
  achievementId: integer("achievement_id").references(() => achievements.id).notNull(),

  // Progress
  progress: integer("progress").default(0).notNull(),
  isUnlocked: boolean("is_unlocked").default(false).notNull(),
  unlockedAt: timestamp("unlocked_at"),

  // Metadata
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  uniqueUserAchievement: uniqueIndex("unique_user_achievement").on(table.userId, table.achievementId),
}));

export const rewards = pgTable("rewards", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description").notNull(),
  icon: varchar("icon", { length: 10 }).notNull(),
  type: rewardTypeEnum("type").notNull(),

  // Requirements
  requiredPoints: integer("required_points").default(0).notNull(),
  requiredLevel: integer("required_level").default(1).notNull(),

  // Reward Value
  value: varchar("value", { length: 100 }).notNull(), // "10%", "100 tokens", etc.
  metadata: jsonb("metadata"), // Additional reward data

  // Status
  isActive: boolean("is_active").default(true).notNull(),
  stock: integer("stock"), // null = unlimited
  claimedCount: integer("claimed_count").default(0).notNull(),

  // Metadata
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const userRewards = pgTable("user_rewards", {
  id: serial("id").primaryKey(),
  // --- AJUSTE 4: Referencia a User.id (varchar para coincidir con estructura existente) ---
  userId: varchar("user_id", { length: 255 }).notNull().references(() => users.id),
  rewardId: integer("reward_id").references(() => rewards.id).notNull(),

  // Claim Status
  isClaimed: boolean("is_claimed").default(false).notNull(),
  claimedAt: timestamp("claimed_at"),
  claimTransactionId: varchar("claim_transaction_id", { length: 255 }),

  // Metadata
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Sistema de Referidos basado en Wallet Addresses
export const referralSourceEnum = pgEnum("referral_source", [
  "direct", // Referido directo
  "link",   // Usando enlace personalizado
  "code",   // Usando código manual
  "social"  // De redes sociales/QRs
]);

export const referralStatusEnum = pgEnum("referral_status", [
  "pending",    // Aguardando acciones del referido
  "completed",  // Referido completó onboarding/recompensas
  "expired"     // Caducado o inválido
]);

export const userReferrals = pgTable("user_referrals", {
  id: serial("id").primaryKey(),
  referrerWalletAddress: varchar("referrer_wallet_address", { length: 42 }).notNull(),
  referredWalletAddress: varchar("referred_wallet_address", { length: 42 }).notNull(),
  referralSource: referralSourceEnum("referral_source").default("direct"),

  // Estado del referido
  status: referralStatusEnum("status").default("pending"),
  referrerPointsAwarded: boolean("referrer_points_awarded").default(false),
  referredPointsAwarded: boolean("referred_points_awarded").default(false),

  // Progreso del referido
  referredCompletedOnboarding: boolean("referred_completed_onboarding").default(false),
  referredFirstProject: boolean("referred_first_project").default(false),

  // Timestamps
  createdAt: timestamp("created_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
  referrerBonusDate: timestamp("referrer_bonus_date"),
  referredBonusDate: timestamp("referred_bonus_date"),
}, (table) => ({
  uniqueReferral: uniqueIndex("unique_user_referral").on(
    table.referrerWalletAddress,
    table.referredWalletAddress
  ),
}));

// --- WHATSAPP BOT SUPPORT TABLE ---
// Estado conversacional para usuarios usando el formulario por WhatsApp
// --- SHORTLINKS MANAGEMENT TABLES ---
// Shortlinks personalizados creados por admins
export const shortlinkTypeEnum = pgEnum("shortlink_type", ["redirect", "landing"]);

export const shortlinks = pgTable("shortlinks", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  destinationUrl: text("destination_url").notNull(), // Primary URL or Fallback
  title: varchar("title", { length: 255 }),
  description: text("description"),

  // Smart QR / Landing Page Features
  type: shortlinkTypeEnum("type").default("redirect").notNull(),
  landingConfig: jsonb("landing_config"), // { logo, slogan, links: [], social: {}, footer: {} }
  assetId: integer("asset_id").references(() => platformAssets.id), // Link to a platform asset (Sprint 5)

  isActive: boolean("is_active").default(true).notNull(),
  createdBy: varchar("created_by", { length: 255 }).references(() => users.walletAddress),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// --- SHORTLINKS ANALYTICS TABLES ---
// Tracking de clicks en shortlinks para marketing analytics
export const shortlinkEvents = pgTable("shortlink_events", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 50 }).notNull(),              // 'w' para /w
  domain: varchar("domain", { length: 100 }),                  // pandoras.finance, pbox.dev
  ip: varchar("ip", { length: 45 }),                           // IPv4/IPv6
  userAgent: text("user_agent"),                                // Navegador/device
  referer: text("referer"),                                     // URL de origen
  utmSource: varchar("utm_source", { length: 100 }),           // google, facebook, etc.
  utmMedium: varchar("utm_medium", { length: 100 }),           // cpc, social, email
  utmCampaign: varchar("utm_campaign", { length: 100 }),       // campaign_name
  utmTerm: varchar("utm_term", { length: 100 }),               // keywords
  utmContent: varchar("utm_content", { length: 100 }),         // content variation
  deviceType: varchar("device_type", { length: 50 }),          // mobile, desktop, tablet
  browser: varchar("browser", { length: 100 }),                // chrome, safari, etc.
  country: varchar("country", { length: 10 }),                 // MX, US, ES
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// --- WHATSAPP BOT SUPPORT TABLES ---

export const gamificationRules = pgTable("gamification_rules", {
    id: uuid("id").defaultRandom().primaryKey(),
    ruleId: varchar("rule_id", { length: 50 }).notNull().unique(), // TG_001
    trigger: varchar("trigger", { length: 50 }).notNull(), // daily_login, etc
    xpReward: integer("xp_reward").default(0).notNull(),
    creditsReward: integer("credits_reward").default(0).notNull(),
    isRepeatable: boolean("is_repeatable").default(false).notNull(),
    cooldownHours: integer("cooldown_hours").default(0).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    condition: jsonb("condition").default({}).notNull(),
    copyTitle: text("copy_title"),
    copyBody: text("copy_body"),

    // Legacy/Sync columns found in production
    pointsXP: integer("points_xp"),
    pointsCredits: integer("points_credits"),
    ipfsMetadata: jsonb("ipfs_metadata"),

    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
});

export const gamificationLogs = pgTable("gamification_logs", {
    id: uuid("id").defaultRandom().primaryKey(),
    eventId: varchar("event_id", { length: 255 }).unique(), // Deterministic Hash
    userId: varchar("user_id", { length: 255 }),
    telegramUserId: varchar("telegram_user_id", { length: 255 }),
    actionType: varchar("action_type", { length: 50 }).notNull(),
    pointsXP: integer("points_xp").default(0).notNull(),
    pointsCredits: integer("points_credits").default(0).notNull(),
    riskScore: decimal("risk_score", { precision: 5, scale: 2 }).default("0.00").notNull(),
    status: varchar("status", { length: 20 }).default('PENDING').notNull(),
    metadata: jsonb("metadata").default({}).notNull(),
    
    // Audit & Blockchain support
    ipfsHash: varchar("ipfs_hash", { length: 255 }),
    adminId: varchar("admin_id", { length: 255 }),
    coreActionId: varchar("core_action_id", { length: 255 }),
    txHash: varchar("tx_hash", { length: 66 }),

    createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const telegramPoints = pgTable("telegram_points", {
    telegramUserId: varchar("telegram_user_id", { length: 255 }).primaryKey(),
    totalXP: integer("total_xp").default(0).notNull(),
    harvestCredits: integer("harvest_credits").default(0).notNull(),
    lockedCredits: integer("locked_credits").default(0).notNull(),
    claimableCredits: integer("claimable_credits").default(0).notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// --- MULTI-FLOW SYSTEM TABLES --- (NUEVO SISTEMA)

// Tabla: whatsapp_users - Identidad base del usuario WhatsApp
export const whatsappUsers = pgTable("whatsapp_users", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()), // UUID
  phone: text("phone").notNull().unique(), // "5213222741987"
  name: text("name"), // opcional, se puede extraer de respuestas
  priorityLevel: text("priority_level").default("normal").notNull(), // 'high', 'normal', 'support'
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// Tabla: whatsapp_sessions - Conversaciones activas con estado dinámico
export const whatsappSessions = pgTable("whatsapp_sessions", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()), // UUID
  userId: text("user_id").references(() => whatsappUsers.id).notNull(),
  flowType: text("flow_type").notNull(), // "eight_q", "high_ticket", "support", "human"
  state: jsonb("state").default({}).notNull(), // datos del progreso específico del flujo
  currentStep: integer("current_step").default(0).notNull(), // pregunta actual (0-8 para eight_q)
  isActive: boolean("is_active").default(true).notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  // Una sola sesión activa por usuario
});

// Tabla: whatsapp_messages - Bitácora completa para análisis y soporte humano
export const whatsappMessages = pgTable("whatsapp_messages", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()), // UUID
  sessionId: text("session_id").references(() => whatsappSessions.id),
  direction: text("direction").notNull(), // "incoming" / "outgoing"
  body: text("body"),
  messageType: text("message_type").default("text").notNull(), // "text", "image", "audio"
  incomingWamid: text("incoming_wamid"),
  timestamp: timestamp("timestamp", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  incomingWamidIdx: uniqueIndex("idx_whatsapp_messages_incoming_wamid_unique").on(table.incomingWamid),
}));

// Export types
export type Project = typeof projects.$inferSelect;
export type User = typeof users.$inferSelect;
export type GamificationProfile = typeof gamificationProfiles.$inferSelect;
export type GamificationEvent = typeof gamificationEvents.$inferSelect;
export type UserPointsRecord = typeof userPoints.$inferSelect;
export type Achievement = typeof achievements.$inferSelect;
export type UserAchievement = typeof userAchievements.$inferSelect;
export type Reward = typeof rewards.$inferSelect;
export type UserReward = typeof userRewards.$inferInsert;
export type UserReferral = typeof userReferrals.$inferSelect;

// WhatsApp Multi-Flow Types - SISTEMA MULTI-FLOW
export type WhatsAppUser = typeof whatsappUsers.$inferSelect;
export type WhatsAppSession = typeof whatsappSessions.$inferSelect;
export type WhatsAppMessage = typeof whatsappMessages.$inferSelect;

// --- EDUCATION / COURSES TABLES ---

export const courseDifficultyEnum = pgEnum("course_difficulty", [
  "beginner",
  "intermediate",
  "advanced",
]);

export const courses = pgTable("courses", {
  id: text("id").primaryKey(),              // slug: "defi-basics"
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),     // DeFi, NFTs, Security, DAO, etc.
  difficulty: courseDifficultyEnum("difficulty").default("beginner").notNull(),
  duration: text("duration").notNull(),     // "2 horas"
  imageUrl: text("image_url"),
  xpReward: integer("xp_reward").default(50).notNull(),
  creditsReward: integer("credits_reward").default(10).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  orderIndex: integer("order_index").default(0).notNull(),
  prerequisites: jsonb("prerequisites").$type<string[]>().default([]).notNull(),
  modules: jsonb("modules").$type<Record<string, unknown>[]>().default([]).notNull(),
  skillsCovered: jsonb("skills_covered").$type<string[]>().default([]).notNull(),
  instructor: text("instructor").default("Pandora's Team").notNull(),
  enrolledCount: integer("enrolled_count").default(0).notNull(),
  completionRate: integer("completion_rate").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
});

export const courseEnrollments = pgTable("course_enrollments", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull(),        // walletAddress (lowercase)
  courseId: text("course_id").notNull().references(() => courses.id, { onDelete: "cascade" }),
  status: text("status").default("in_progress").notNull(), // in_progress | completed
  progressPct: integer("progress_pct").default(0).notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
// }, (table) => ({
//   uniqueEnrollment: uniqueIndex("unique_course_enrollment").on(table.userId, table.courseId),
// }));
});

// Education types
export type Course = typeof courses.$inferSelect;
export type CourseEnrollment = typeof courseEnrollments.$inferSelect;


// --- GOVERNANCE CALENDAR TABLES ---

export const governanceEventTypeEnum = pgEnum("governance_event_type", [
  "on_chain_proposal", // Propuesta oficial on-chain
  "off_chain_signal",  // Señalización off-chain (Snapshot, etc.)
  "meeting",           // Reunión de gobernanza/AMA
  "update"             // Actualización de protocolo
]);

export const governanceEventStatusEnum = pgEnum("governance_event_status", [
  "scheduled", // Programado futuro
  "active",    // Actualmente activo
  "completed", // Finalizado
  "cancelled"  // Cancelado
]);

export const governanceEvents = pgTable("governance_events", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  startDate: timestamp("start_date", { withTimezone: true }).notNull(),
  endDate: timestamp("end_date", { withTimezone: true }),
  type: governanceEventTypeEnum("type").default("on_chain_proposal").notNull(),
  status: governanceEventStatusEnum("status").default("scheduled").notNull(),
  externalLink: text("external_link"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// --- GOVERNANCE INDEXER TABLES (HYBRID CORE) ---

export const governorSyncState = pgTable("governor_sync_state", {
  id: serial("id").primaryKey(),
  governorAddress: varchar("governor_address", { length: 42 }).notNull().unique(),
  chainId: integer("chain_id").notNull(),
  lastProcessedBlock: integer("last_processed_block").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const governanceProposals = pgTable("governance_proposals", {
  id: serial("id").primaryKey(),
  proposalId: varchar("proposal_id", { length: 255 }).notNull(),
  protocolId: integer("protocol_id").references(() => projects.id).notNull(),
  governorAddress: varchar("governor_address", { length: 42 }).notNull(),
  chainId: integer("chain_id").notNull(),
  proposer: varchar("proposer", { length: 42 }).notNull(),
  description: text("description").notNull(),
  targets: jsonb("targets").notNull().default([]),
  values: jsonb("values").notNull().default([]),
  calldatas: jsonb("calldatas").notNull().default([]),
  startBlock: integer("start_block").notNull(),
  endBlock: integer("end_block").notNull(),

  // Agregados Dinamicos
  forVotes: decimal("for_votes", { precision: 78, scale: 0 }).notNull().default("0"),
  againstVotes: decimal("against_votes", { precision: 78, scale: 0 }).notNull().default("0"),
  abstainVotes: decimal("abstain_votes", { precision: 78, scale: 0 }).notNull().default("0"),
  quorum: decimal("quorum", { precision: 78, scale: 0 }).notNull().default("0"),
  participationRate: decimal("participation_rate", { precision: 10, scale: 4 }).notNull().default("0"),
  quorumReached: boolean("quorum_reached").notNull().default(false),
  totalVotingSupplySnapshot: decimal("total_voting_supply_snapshot", { precision: 78, scale: 0 }).notNull().default("0"),
  quorumSnapshot: decimal("quorum_snapshot", { precision: 78, scale: 0 }).notNull().default("0"),

  status: integer("status").notNull().default(0), // Governor State Enum (0=Pending, 1=Active, 7=Executed...)

  isExecuted: boolean("is_executed").notNull().default(false),
  isCanceled: boolean("is_canceled").notNull().default(false),

  snapshotBlock: integer("snapshot_block"),
  deadlineBlock: integer("deadline_block"),
  isInvalid: boolean("is_invalid").notNull().default(false),

  createdTxHash: varchar("created_tx_hash", { length: 66 }).notNull(),
  createdBlockNumber: integer("created_block_number").notNull(),
  blockHash: varchar("block_hash", { length: 66 }),

  blockNumberIndexed: integer("block_number_indexed"),
  indexerVersion: varchar("indexer_version", { length: 50 }).default("1.1.0"),
  governorVersion: varchar("governor_version", { length: 50 }),

  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  // The same numerical ID could technically be emitted by two different Governors.
  unqProposal: uniqueIndex("unq_governance_proposal").on(t.proposalId, t.governorAddress, t.chainId),
  protocolIdx: index("gov_proposals_protocol_idx").on(t.protocolId),
  statusIdx: index("gov_proposals_status_idx").on(t.status),
}));

export const governanceVotes = pgTable("governance_votes", {
  id: serial("id").primaryKey(),
  proposalId: varchar("proposal_id", { length: 255 }).notNull(),
  voterAddress: varchar("voter_address", { length: 42 }).notNull(),
  support: integer("support").notNull(), // 0=Against, 1=For, 2=Abstain
  weight: decimal("weight", { precision: 78, scale: 0 }).notNull(),
  reason: text("reason"),

  txHash: varchar("tx_hash", { length: 66 }).notNull(),
  logIndex: integer("log_index").notNull().default(0),
  blockNumber: integer("block_number").notNull(),
  blockHash: varchar("block_hash", { length: 66 }),
  chainId: integer("chain_id").notNull(),
  governorAddress: varchar("governor_address", { length: 255 }).notNull(),

  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  unqVoteLog: uniqueIndex("unq_governance_vote_log").on(t.txHash, t.logIndex, t.chainId),
  unqVoterProposal: uniqueIndex("unq_governance_voter_proposal").on(t.voterAddress, t.proposalId, t.governorAddress, t.chainId),
  blockIdx: index("gov_votes_block_idx").on(t.blockNumber),
}));

export const governanceExecutions = pgTable("governance_executions", {
  id: serial("id").primaryKey(),
  proposalId: varchar("proposal_id", { length: 255 }).notNull(),
  executorAddress: varchar("executor_address", { length: 42 }).notNull(),
  txHash: varchar("tx_hash", { length: 66 }).notNull().unique(),
  blockNumber: integer("block_number").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  unqExecution: uniqueIndex("unq_governance_execution").on(t.proposalId),
}));

// --- AUTH CHALLENGES TABLE ---
// Stores ephemeral nonces for SIWE authentication
export const authChallenges = pgTable("auth_challenges", {
  id: serial("id").primaryKey(),
  address: varchar("address", { length: 42 }).notNull(), // User's wallet address
  nonce: varchar("nonce", { length: 255 }).notNull().unique(), // The strict nonce
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  // Enforce 1 active nonce per address to prevent race conditions and clutter
  // addressIndex: uniqueIndex("auth_challenges_address_idx").on(table.address),
}));

/**
 * Passkey linking (Phase 3): asocia una wallet in-app creada por passkey con
 * la cuenta canónica existente. El login SIWE de la passkey resuelve al usuario
 * original sin crear una identidad nueva.
 */
export const passkeyIdentityLinks = pgTable("passkey_identity_links", {
  id: uuid("id").defaultRandom().primaryKey(),
  passkeyWallet: varchar("passkey_wallet", { length: 42 }).notNull().unique(),
  userId: varchar("user_id", { length: 255 }).notNull().references(() => users.id, { onDelete: "cascade" }),
  /** Host/rpId donde se enroló la passkey (dash/admin/nexus son credenciales distintas). */
  rpDomain: varchar("rp_domain", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

/**
 * Agora Marketplace listings (curados): la única fuente pública del marketplace.
 * El catálogo público lee sólo `status = 'PUBLISHED'`; un tenant nunca publica
 * su propia ficha sin aprobación humana (DRAFT → IN_REVIEW → APPROVED → PUBLISHED).
 */
export const marketplaceListings = pgTable("marketplace_listings", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: "restrict" }),
  canonicalOrgId: text("canonical_org_id").notNull(),
  tenantSlug: text("tenant_slug").notNull(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  tagline: text("tagline"),
  description: text("description").notNull(),
  /** RWA_REAL_ESTATE | FITNESS | LIFESTYLE_REWARDS | ANIMAL_RESCUE_FAUNA | SAAS_SOFTWARE | GROWTH_SERVICES | OTHER */
  category: text("category").notNull().default("OTHER"),
  iconUrl: text("icon_url"),
  coverUrl: text("cover_url"),
  screenshots: jsonb("screenshots").$type<string[]>().notNull().default([]),
  platforms: jsonb("platforms").$type<string[]>().notNull().default([]),
  links: jsonb("links").$type<Record<string, string | null>>().notNull().default({}),
  cta: jsonb("cta").$type<Record<string, unknown>>().notNull().default({}),
  badges: jsonb("badges").$type<string[]>().notNull().default([]),
  featured: boolean("featured").notNull().default(false),
  status: text("status").notNull().default("DRAFT"),
  version: integer("version").notNull().default(1),
  submittedBy: text("submitted_by"),
  approvedBy: text("approved_by"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  statusIdx: index("marketplace_listings_status_idx").on(t.status, t.featured),
  tenantIdx: index("marketplace_listings_tenant_idx").on(t.tenantSlug),
}));

/**
 * marketplace_events — analítica anónima del marketplace (view / click / lead).
 * Sin PII: sólo listing, canal, destino y UTM. Fuente de métricas de Agora.
 */
export const marketplaceEvents = pgTable("marketplace_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  listingId: uuid("listing_id").notNull().references(() => marketplaceListings.id, { onDelete: "cascade" }),
  listingSlug: text("listing_slug").notNull(),
  /** view | click | lead */
  eventType: text("event_type").notNull(),
  /** web | mobile | tma | unknown */
  channel: text("channel").notNull().default("web"),
  target: text("target"),
  path: text("path"),
  utmSource: text("utm_source"),
  utmMedium: text("utm_medium"),
  utmCampaign: text("utm_campaign"),
  utmContent: text("utm_content"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  listingIdx: index("marketplace_events_listing_idx").on(t.listingId, t.eventType, t.createdAt),
  createdIdx: index("marketplace_events_created_idx").on(t.createdAt),
}));

export type MarketplaceEvent = typeof marketplaceEvents.$inferSelect;

/**
 * Expediente RWA estructurado: activo/titular, derechos, gobernanza,
 * evidencia y salida. Checklist verificable antes de abrir revisión o firmar.
 */
export const rwaExpedientes = pgTable("rwa_expedientes", {
  id: uuid("id").defaultRandom().primaryKey(),
  canonicalOrgId: text("canonical_org_id").notNull().default("pandoras"),
  projectSlug: text("project_slug"),
  title: text("title").notNull(),
  status: text("status").notNull().default("DRAFT"),
  sections: jsonb("sections").$type<Record<string, unknown>>().notNull().default({}),
  missing: jsonb("missing").$type<string[]>().notNull().default([]),
  createdBy: text("created_by"),
  updatedBy: text("updated_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Ledger unificado de acciones gobernadas: qué se propuso, quién autorizó y
 * qué pasó (resultado/ejecución). Es la fuente única para auditoría de
 * contenido, envíos, aprobaciones y pagos.
 */
export const hermesActionLedger = pgTable("hermes_action_ledger", {
  id: uuid("id").defaultRandom().primaryKey(),
  canonicalOrgId: text("canonical_org_id").notNull(),
  actionType: text("action_type").notNull(),
  capability: text("capability").notNull(),
  resourceScope: text("resource_scope"),
  proposedBy: text("proposed_by"),
  proposal: jsonb("proposal").$type<Record<string, unknown>>().notNull().default({}),
  status: text("status").notNull().default("PROPOSED"),
  approvedBy: text("approved_by"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  executedAt: timestamp("executed_at", { withTimezone: true }),
  result: jsonb("result").$type<Record<string, unknown> | null>(),
  correlationId: text("correlation_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  orgStatusIdx: index("hermes_action_ledger_org_status_idx").on(t.canonicalOrgId, t.status, t.createdAt),
  correlationIdx: index("hermes_action_ledger_correlation_idx").on(t.correlationId),
}));

/**
 * Portal passkeys (Phase 3): mapping de una wallet in-app de thirdweb creada
 * con passkey hacia el tenant/installedProduct del portal. Permite login sin
 * correo manteniendo la misma sesión HttpOnly del portal.
 */
export const portalPasskeyLinks = pgTable("portal_passkey_links", {
  id: uuid("id").defaultRandom().primaryKey(),
  walletAddress: varchar("wallet_address", { length: 42 }).notNull().unique(),
  installedProductId: varchar("installed_product_id", { length: 120 }).notNull(),
  projectId: integer("project_id").notNull(),
  product: varchar("product", { length: 50 }).default("HERMES").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

// --- EMAIL METRICS TABLES ---

// Tabla para almacenar métricas de envío de emails desde Resend webhooks
export const emailMetrics = pgTable("email_metrics", {
  id: serial("id").primaryKey(),
  emailId: varchar("email_id", { length: 255 }).unique().notNull(),
  type: varchar("type", { length: 50 }).default('unknown').notNull(), // creator_welcome, founders, utility, etc.
  status: varchar('status', { length: 20 }).default('pending').notNull(), // pending, delivered, opened, clicked, bounced, etc.
  recipient: varchar("recipient", { length: 255 }).notNull(),
  emailSubject: text("email_subject"),
  clickedUrl: text("clicked_url"), // URL que se clickeó
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  openedAt: timestamp("opened_at", { withTimezone: true }),
  clickedAt: timestamp("clicked_at", { withTimezone: true }),
  bouncedAt: timestamp("bounced_at", { withTimezone: true }),
  complaintAt: timestamp("complaint_at", { withTimezone: true }),
  userAgent: text("user_agent"), // Para analytics de opened
  ipAddress: varchar("ip_address", { length: 45 }), // IPv4/IPv6 para tracking
  metadata: jsonb("metadata").default({}), // Datos extras del webhook
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => ({
  typeStatusIndex: index("email_metrics_type_status_idx").on(table.type, table.status),
  statusIndex: index("email_metrics_status_idx").on(table.status),
  recipientIndex: index("email_metrics_recipient_idx").on(table.recipient),
  createdAtIndex: index("email_metrics_created_at_idx").on(table.createdAt),
}));

// Shortlinks Types
export type ShortlinkEvent = typeof shortlinkEvents.$inferSelect;
export type Shortlink = typeof shortlinks.$inferSelect;

// Email Metrics Types
export type EmailMetric = typeof emailMetrics.$inferSelect;

// --- DAO ACTIVITIES & REWARDS TABLES ---

export const daoActivityTypeEnum = pgEnum("dao_activity_type", [
  "social",    // Retweet, Follow, Share
  "on_chain",  // Vote, Delegate, Hold Token
  "content",   // Write Article, Video
  "custom"     // Manual task
]);

export const daoActivityStatusEnum = pgEnum("dao_activity_status", [
  "active",
  "paused",
  "ended"
]);

export const daoActivitySubmissionStatusEnum = pgEnum("dao_activity_submission_status", [
  "pending",
  "approved",
  "rejected"
]);

export const daoActivities = pgTable("dao_activities", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),

  // Rewards
  rewardAmount: decimal("reward_amount", { precision: 18, scale: 6 }).default("0").notNull(),
  rewardTokenSymbol: varchar('reward_token_symbol', { length: 20 }).default('PBOX').notNull(), // PBOX, USDC, ETH
  category: varchar('category', { length: 50 }).default('social'), // 'social', 'labor', 'governance'
  requirements: jsonb('requirements').default({}), // For complex logic

  // Config
  type: daoActivityTypeEnum("type").default("custom").notNull(),
  status: daoActivityStatusEnum("status").default("active").notNull(),
  externalLink: text("external_link"),
  startedAt: timestamp('started_at', { withTimezone: true }), // For staking start

  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const daoActivitySubmissions = pgTable("dao_activity_submissions", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id"), // Optional denormalization or required if API relies on it
  activityId: integer("activity_id").references(() => daoActivities.id).notNull(),
  userWallet: varchar("user_wallet", { length: 42 }).notNull(), // Wallet for payout

  // Proof
  proofData: text("proof_data"), // URL or text explanation
  status: daoActivitySubmissionStatusEnum("status").default("pending").notNull(),
  feedback: text("feedback"), // Rejection reason or cheer

  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow(),
  startedAt: timestamp("started_at", { withTimezone: true }), // For staking start
  statusUpdatedAt: timestamp("status_updated_at", { withTimezone: true }), // When status changed
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
});

// --- NEW DAO ARCHITECTURE TABLES ---

export const daoMembers = pgTable("dao_members", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id).notNull(),
  wallet: varchar("wallet", { length: 42 }).notNull(),
  votingPower: decimal("voting_power", { precision: 18, scale: 6 }).default("0.000000").notNull(),
  artifactsCount: integer("artifacts_count").default(0).notNull(),
  // sourceCampaignId: integer("source_campaign_id").references(() => campaigns.id),
  joinedAt: timestamp("joined_at", { withTimezone: true }).defaultNow().notNull(),
  lastActiveAt: timestamp("last_active_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  // uniqueProjectMember: uniqueIndex("unique_project_member").on(table.projectId, table.wallet),
  // projectIndex: index("dao_member_project_idx").on(table.projectId),
  // walletIndex: index("dao_member_wallet_idx").on(table.wallet),
  // campaignIndex: index("dao_member_campaign_idx").on(table.sourceCampaignId),
}));

export const daoTreasury = pgTable("dao_treasury", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id).notNull().unique(),
  nativeBalance: decimal("native_balance", { precision: 18, scale: 6 }).default("0.000000").notNull(),
  usdcBalance: decimal("usdc_balance", { precision: 18, scale: 6 }).default("0.000000").notNull(),
  pboxBalance: decimal("pbox_balance", { precision: 18, scale: 6 }).default("0.000000").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const daoTreasurySnapshots = pgTable("dao_treasury_snapshots", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id).notNull(),
  token: varchar("token", { length: 50 }).notNull(), // e.g., 'ETH', 'USDC'
  balance: decimal("balance", { precision: 18, scale: 6 }).notNull(),
  usdValue: decimal("usd_value", { precision: 18, scale: 6 }),
  blockNumber: bigint("block_number", { mode: "number" }),
  timestamp: timestamp("timestamp", { withTimezone: true }).defaultNow().notNull(),
});
// , (table) => ({
//   projectTokenIdx: index("dao_treasury_snapshot_project_token_idx").on(table.projectId, table.token),
// }));


// DAO Chat / Forum Tables

export const daoThreads = pgTable("dao_threads", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(), // Assuming relation is managed manually or via ID for now to avoid circular deps if projects is defined earlier
  authorAddress: varchar("author_address", { length: 42 }).notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  category: varchar('category', { length: 50 }).default('general'),
  isOfficial: boolean('is_official').default(false),
  isPinned: boolean('is_pinned').default(false),
  isLocked: boolean("is_locked").default(false),
  viewCount: integer("view_count").default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow()
});

export const daoPosts = pgTable("dao_posts", {
  id: serial("id").primaryKey(),
  threadId: integer("thread_id").notNull().references(() => daoThreads.id, { onDelete: 'cascade' }),
  authorAddress: varchar("author_address", { length: 42 }).notNull(),
  content: text("content").notNull(),
  isSolution: boolean("is_solution").default(false),
  likesCount: integer("likes_count").default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow()
});

export const userBalances = pgTable("user_balances", {
  walletAddress: varchar("wallet_address", { length: 42 }).primaryKey(),
  pboxBalance: decimal("pbox_balance", { precision: 18, scale: 2 }).default("0").notNull(),
  usdcBalance: decimal("usdc_balance", { precision: 18, scale: 6 }).default("0").notNull(),
  ethBalance: decimal("eth_balance", { precision: 18, scale: 18 }).default("0").notNull(),
  nonce: integer("nonce").default(0).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const withdrawals = pgTable("withdrawals", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(), // FK to projects (needed for treasury lookups & cooldown scoping)
  walletAddress: varchar("wallet_address", { length: 42 }).notNull(),
  amount: decimal("amount", { precision: 18, scale: 6 }).notNull(),
  currency: varchar("currency", { length: 20 }).default('USDC').notNull(),
  status: varchar("status", { length: 20 }).default('pending').notNull(), // pending, processing, completed, failed
  txHash: varchar("tx_hash", { length: 66 }),
  nonce: integer("nonce").notNull(),
  signature: text("signature").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  processedAt: timestamp("processed_at"),
  error: text("error"),
});

export const distributionBatches = pgTable("distribution_batches", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  totalAmount: decimal("total_amount", { precision: 18, scale: 6 }).notNull(),
  totalHolders: integer("total_holders").notNull(),
  currency: varchar("currency", { length: 10 }).default('USDC').notNull(),
  status: varchar("status", { length: 20 }).default('pending').notNull(),
  txHash: varchar("tx_hash", { length: 66 }),
  executedBy: varchar("executed_by", { length: 42 }).notNull(),
  batchMetadata: jsonb("batch_metadata").default('{}'),
  failureReason: text("failure_reason"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Platform Settings (Global Configuration)
export const platformSettings = pgTable("platform_settings", {
  id: serial("id").primaryKey(),
  key: varchar("key", { length: 255 }).unique().notNull(), // e.g., 'apply_gate_enabled'
  value: text("value"), // JSON string or text value
  description: text("description"), // For admin UI context
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  updatedBy: varchar("updated_by", { length: 42 }), // Admin wallet who changed it
});


// DAO Activities Types
export type DaoActivity = typeof daoActivities.$inferSelect;
export type DaoActivitySubmission = typeof daoActivitySubmissions.$inferSelect;

export type DaoThread = typeof daoThreads.$inferSelect;
export type DaoPost = typeof daoPosts.$inferSelect;
export type UserBalance = typeof userBalances.$inferSelect;
export type PlatformSetting = typeof platformSettings.$inferSelect;
export type AuthChallenge = typeof authChallenges.$inferSelect;
export type DaoReward = typeof daoRewards.$inferSelect;

// DAO Financial Rewards (claims)
export const daoRewards = pgTable("dao_rewards", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull(),
  walletAddress: varchar("wallet_address", { length: 42 }).notNull(),
  amount: decimal("amount", { precision: 18, scale: 6 }).notNull(),
  token: varchar("token", { length: 20 }).default('USDC').notNull(),
  reason: text("reason").notNull(),
  claimBatchId: integer("claim_batch_id"),
  claimedAt: timestamp("claimed_at"),
  txHash: varchar("tx_hash", { length: 66 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// =========================================================
// MARKETING OS TABLES
// =========================================================

export const triggerTypeEnum = pgEnum("trigger_type", [
  "manual",
  "auto_registration",
  "api_event",
]);

export const executionStatusEnum = pgEnum("execution_status", [
  "active",
  "paused",
  "completed",
  "intercepted",
  "failed"
]);

export const marketingCampaigns = pgTable("marketing_campaigns", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  triggerType: triggerTypeEnum("trigger_type").default("manual").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  // Configuration for the campaign (flow steps, timing, messages)
  // Format: { steps: [{ day: 0, type: 'whatsapp', content: '...', conditions: {} }] }
  config: jsonb("config").notNull().default('{}'),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const marketingExecutions = pgTable("marketing_executions", {
  id: varchar("id", { length: 36 }).primaryKey(), // using uuid string
  userId: varchar("user_id", { length: 255 }), // Link to users table (optional)
  leadId: varchar("lead_id", { length: 36 }),  // Link to whatsapp leads (optional) (using varchar mostly for flexible linking)
  campaignId: integer("campaign_id").references(() => marketingCampaigns.id).notNull(),
  status: executionStatusEnum("status").default("active").notNull(),
  currentStageIndex: integer("current_stage_index").default(0).notNull(),
  nextRunAt: timestamp("next_run_at"), // Critical for Cron

  // Execution Data
  data: jsonb("data").default({}).notNull(),
  history: jsonb("history").default([]).notNull(),
  metadata: jsonb("metadata").default({}).notNull(),

  error: text("error"),

  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
// =========================================================
// PANDORA CORE INTEGRATIONS MODULE
// =========================================================

export const integrationEnvironmentEnum = pgEnum("integration_environment", [
  "staging",
  "production"
]);

export const integrationPermissionEnum = pgEnum("integration_permission", [
  "deploy",
  "read",
  "governance",
  "treasury"
]);

export const auditActorTypeEnum = pgEnum("audit_actor_type", [
  "integration",
  "admin",
  "system"
]);

export const webhookStatusEnum = pgEnum("webhook_status", [
  "pending",
  "sent",
  "failed"
]);

export const publicIntegrations = pgTable("public_integrations", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).references(() => projects.slug, { onDelete: 'cascade' }).notNull(),
  landingPublicId: varchar("landing_public_id", { length: 255 }).notNull().unique(),
  productFamilyId: integer("product_family_id"), // Optional: Route leads to a specific family
  
  // Security & Capabilities
  apiKeyHash: text("api_key_hash").notNull(),
  keyFingerprint: varchar("key_fingerprint", { length: 255 }).notNull(),
  allowedCapabilities: jsonb("allowed_capabilities").default([]).notNull(), // ['hermes:chat:public', 'leads:capture:public']
  knowledgeScope: varchar("knowledge_scope", { length: 50 }).default('PUBLIC_LANDING').notNull(),
  rateLimitPolicy: jsonb("rate_limit_policy").default({ requestsPerMinute: 30, messagesPerMinute: 10 }).notNull(),
  
  // State
  isActive: boolean("is_active").default(true).notNull(),
  
  // Audit
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const integrationClients = pgTable("integration_clients", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  environment: integrationEnvironmentEnum("environment").default("staging").notNull(),
  projectId: integer("project_id").references(() => projects.id), // Link to project (if applicable)

  // Security
  apiKeyHash: text("api_key_hash").notNull(),
  keyFingerprint: varchar("key_fingerprint", { length: 255 }).notNull(), // for UI display/audit

  // Webhooks
  callbackUrl: text("callback_url"),
  callbackSecretHash: text("callback_secret_hash"),

  // Permissions & State
  permissions: jsonb("permissions").default([]).notNull(), // Array of permissions
  isActive: boolean("is_active").default(true).notNull(),

  // Audit
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),

  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  event: varchar("event", { length: 50 }).notNull(),
  category: varchar("category", { length: 50 }).notNull(),
  address: varchar("address", { length: 42 }),
  tenantId: varchar("tenant_id", { length: 100 }),
  ip: varchar("ip", { length: 45 }).notNull(),
  userAgent: text("userAgent"),
  success: boolean("success").notNull(),
  errorCode: varchar("error_code", { length: 50 }),
  metadata: jsonb("metadata").default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const webhookEvents = pgTable("webhook_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  clientId: uuid("client_id").references(() => integrationClients.id).notNull(),

  event: varchar("event", { length: 255 }).notNull(),
  payload: jsonb("payload").notNull(),

  status: webhookStatusEnum("status").default("pending").notNull(),
  attempts: integer("attempts").default(0).notNull(),
  nextRetryAt: timestamp("next_retry_at", { withTimezone: true }),

  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// Integrations Types
export type IntegrationClient = typeof integrationClients.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type WebhookEvent = typeof webhookEvents.$inferSelect;

// =========================================================
// PAYMENT EVENT INBOX (Idempotency Boundary - P1-6)
// =========================================================
export const paymentInboxStatusEnum = pgEnum("payment_inbox_status", [
  "RECEIVED", // Initial state
  "PROCESSING", // Claimed by a worker
  "PROCESSED", // Successfully settled
  "FAILED_RETRYABLE", // Transient failure
  "FAILED_FINAL", // Permanent failure
  "IGNORED", // Duplicate or irrelevant
  // Legacy states for compatibility during migration
  "pending",
  "processed",
  "failed",
  "ignored"
]);

export const paymentInboxEvents = pgTable("payment_inbox_events", {
  id: varchar("id", { length: 255 }).primaryKey(), // providerEventId (e.g. from thirdweb webhook)
  provider: varchar("provider", { length: 50 }).notNull(), // 'THIRDWEB', 'STRIPE', 'WIRE', 'EXECUTIVE'
  paymentIntentId: varchar("payment_intent_id", { length: 255 }), // Can be null if unresolved
  payload: jsonb("payload").notNull(), // Raw event payload
  status: paymentInboxStatusEnum("status").default("RECEIVED").notNull(),
  
  // Lease and Retry Mechanism (H13)
  claimedAt: timestamp("claimed_at", { withTimezone: true }),
  leaseExpiresAt: timestamp("lease_expires_at", { withTimezone: true }),
  attemptCount: integer("attempt_count").default(0).notNull(),
  lastError: text("last_error"),
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }),
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
}, (t) => ({
  intentIdx: index("payment_inbox_intent_idx").on(t.paymentIntentId),
  providerStatusIdx: index("payment_inbox_provider_status_idx").on(t.provider, t.status),
  retryIdx: index("payment_inbox_retry_idx").on(t.status, t.nextAttemptAt), // For retry worker
}));

export type PaymentInboxEvent = typeof paymentInboxEvents.$inferSelect;



// =========================================================
// SOVEREIGN SCHEDULER TABLES
// =========================================================

export const bookingStatusEnum = pgEnum("booking_status", [
  "pending",
  "confirmed",
  "rejected",
  "cancelled",
  "rescheduled",
  "no_show",
  "completed"
]);

export const meetingStatusEnum = pgEnum("meeting_status", [
  "scheduled",
  "starting",
  "live",
  "ended",
  "cancelled"
]);

export const participantTypeEnum = pgEnum("participant_type", [
  "collaborator",
  "external_guest",
  "anonymous_guest"
]);

export const participantRoleEnum = pgEnum("participant_role", [
  "host",
  "co_host",
  "participant",
  "guest"
]);

export const schedulingSlots = pgTable("scheduling_slots", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 255 }).references(() => users.id).notNull(), // The host (Admin/Creator)
  startTime: timestamp("start_time", { withTimezone: true }).notNull(),
  endTime: timestamp("end_time", { withTimezone: true }).notNull(),
  isBooked: boolean("is_booked").default(false).notNull(),
  reservedUntil: timestamp("reserved_until", { withTimezone: true }),
  reservedBy: varchar("reserved_by", { length: 255 }), // fingerprint or email
  type: varchar("type", { length: 50 }).default("30_min").notNull(), // '15_min', '30_min', '60_min'

  // Metadata
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const schedulingBookings = pgTable("scheduling_bookings", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  slotId: text("slot_id").references(() => schedulingSlots.id).notNull(),

  // Lead Info
  leadName: text("lead_name").notNull(),
  leadEmail: text("lead_email").notNull(),
  leadPhone: text("lead_phone"), // Optional if email preferred
  notificationPreference: varchar("notification_preference", { length: 20 }).default("email").notNull(), // 'email', 'whatsapp', 'both'

  // Status & Details
  status: bookingStatusEnum("status").default("pending").notNull(),
  meetingLink: text("meeting_link"), // Google Meet / Zoom generated or static
  notes: text("notes"), // User's comments/questions

  // Metadata
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  cancellationReason: text("cancellation_reason"),
});

// =========================================================
// SOVEREIGN MEET (Jitsi/Video Meetings)
// =========================================================

export const meetings = pgTable("meetings", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  canonicalOrgId: text("canonical_org_id").notNull(), // Strict Tenant Isolation
  appointmentId: text("appointment_id").references(() => schedulingBookings.id), // Link to Agenda
  dealRoomId: uuid("deal_room_id"), // Deal Room asociado (propuesta y seguimiento)
  hostCollaboratorId: integer("host_collaborator_id").references(() => nexusCollaborators.id), // The actual owner/host
  
  jitsiRoomId: text("jitsi_room_id"), // Sovereign Jitsi Meet ID
  presentationId: text("presentation_id"), // slug del deck (p. ej. "celeste")
  // Asunto de la reunión. Presentaciones: título del deck. Externas: título libre.
  title: text("title"),
  // Si el host quiere el correo automático de cortesía al finalizar. El envío
  // manual del resumen no depende de este flag.
  followUpEnabled: boolean("follow_up_enabled").default(true).notNull(),

  /**
   * Paso 3 · estado del seguimiento post-reunión.
   * SENT → RESPONDED | REMINDER → CLOSED_WON | CLOSED_LOST.
   * null = todavía no se ha enviado nada.
   */
  followUpStage: varchar("follow_up_stage", { length: 24 }),
  followUpRespondedAt: timestamp("follow_up_responded_at", { withTimezone: true }),
  followUpReminderAt: timestamp("follow_up_reminder_at", { withTimezone: true }),
  followUpReminderSentAt: timestamp("follow_up_reminder_sent_at", { withTimezone: true }),
  followUpClosedAt: timestamp("follow_up_closed_at", { withTimezone: true }),
  followUpCloseReason: varchar("follow_up_close_reason", { length: 64 }),
  followUpCloseNote: text("follow_up_close_note"),

  
  status: meetingStatusEnum("status").default("scheduled").notNull(),
  
  startsAt: timestamp("starts_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  startedAt: timestamp("started_at", { withTimezone: true }),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  // Borrado lógico de la agenda: la reunión y su historial se conservan, solo
  // deja de listarse. Nunca se hace DELETE físico de una reunión.
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  
  aiSummary: text("ai_summary"), // Summary generated by Gemini 1.5 Pro
  presenterNotes: text("presenter_notes"), // Guión contextual de ESTA sesión (host)
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Estado compartido del deck dentro de la sala.
 * Tabla ADOPTADA del checkout principal: ya existía en producción, por lo que es la
 * única fuente de verdad (no se duplica en columnas de `meetings`).
 */
export const meetingPresentationState = pgTable("meeting_presentation_state", {
  meetingId: text("meeting_id").primaryKey(),
  presentationId: text("presentation_id").notNull(),
  slideIndex: integer("slide_index").notNull().default(0),
  presentationOpen: boolean("presentation_open").notNull().default(false),
  updatedBy: text("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const meetingFollowUpStatusEnum = pgEnum("meeting_follow_up_status", [
  "pending",
  "sent",
  "no_action"
]);

export const meetingParticipants = pgTable("meeting_participants", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  meetingId: text("meeting_id").references(() => meetings.id).notNull(),
  identityId: varchar("identity_id", { length: 255 }), // Can be null for anonymous guests
  joinToken: varchar("join_token", { length: 64 }).unique(), // Identifica al invitado y registra asistencia
  // Email de invitación y documento de aceptación (nullable: invitados anónimos).
  email: varchar("email", { length: 255 }),
  participantType: participantTypeEnum("participant_type").default("anonymous_guest").notNull(),
  role: participantRoleEnum("role").default("guest").notNull(),
  
  followUpStatus: meetingFollowUpStatusEnum("follow_up_status").default("pending").notNull(),

  invitedAt: timestamp("invited_at", { withTimezone: true }).defaultNow(),
  joinedAt: timestamp("joined_at", { withTimezone: true }),
  leftAt: timestamp("left_at", { withTimezone: true }),

  // Recordatorios (idempotencia: NULL = pendiente de enviar)
  reminder24hSentAt: timestamp("reminder_24h_sent_at", { withTimezone: true }),
  reminder1hSentAt: timestamp("reminder_1h_sent_at", { withTimezone: true }),

  // Resumen post-sesión enviado (independiente del correo de cortesía).
  summarySentAt: timestamp("summary_sent_at", { withTimezone: true }),
});

export const meetingPresenceSessions = pgTable("meeting_presence_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  meetingId: text("meeting_id").notNull().references(() => meetings.id, { onDelete: "cascade" }),
  participantId: text("participant_id"), // meeting_participants.id (null para anónimos)
  identity: text("identity").notNull(), // quién está en la sala (email o guest:<id>)
  joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  leftAt: timestamp("left_at", { withTimezone: true }),
  source: varchar("source", { length: 32 }).notNull().default("client"), // client | provider-webhook
});

/**
 * 🚪 Sala de espera de Sovereign Meet.
 *
 * El invitado que abre su enlace personal espera en el portal (no en Jitsi).
 * Aquí se registra su solicitud para que el host la vea dentro de la sala y
 * decida admitirlo o rechazarlo. `identity` es la misma clave canónica que usa
 * `meeting_presence_sessions` (`participant:<id>` o `collaborator:<id>`).
 */
export const meetingLobbyEntries = pgTable(
  "meeting_lobby_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    meetingId: text("meeting_id").notNull().references(() => meetings.id, { onDelete: "cascade" }),
    participantId: text("participant_id"),
    identity: text("identity").notNull(),
    displayName: text("display_name"),
    status: varchar("status", { length: 16 }).notNull().default("waiting"), // waiting | admitted | denied | left
    requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedBy: text("decided_by"),
  },
  (table) => ({
    meetingIdentityIdx: uniqueIndex("meeting_lobby_entries_meeting_identity_idx").on(
      table.meetingId,
      table.identity
    ),
    meetingStatusIdx: index("meeting_lobby_entries_meeting_status_idx").on(
      table.meetingId,
      table.status,
      table.requestedAt
    ),
  })
);

export const meetingActionItemStatusEnum = pgEnum("meeting_action_item_status", [
  "pending",
  "in_progress",
  "completed",
  "cancelled"
]);

export const meetingActionItems = pgTable("meeting_action_items", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  meetingId: text("meeting_id").references(() => meetings.id).notNull(),
  canonicalOrgId: text("canonical_org_id").notNull(),
  
  task: text("task").notNull(),
  assigneeName: text("assignee_name"),
  assigneeIdentityId: varchar("assignee_identity_id", { length: 255 }), // Can link to user/collaborator if resolved
  
  status: meetingActionItemStatusEnum("status").default("pending").notNull(),

  /**
   * Origen de la tarea:
   *   manual → la escribió el host en la Minuta (nunca se borra al procesar audio)
   *   ai     → la generó el resumen de la grabación (se reemplaza al reprocesar)
   */
  source: varchar("source", { length: 16 }).default("manual").notNull(),

  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type MarketingCampaign = typeof marketingCampaigns.$inferSelect;
export type MarketingExecution = typeof marketingExecutions.$inferSelect;

// Scheduler Types
export type SchedulingSlot = typeof schedulingSlots.$inferSelect;
export type SchedulingBooking = typeof schedulingBookings.$inferSelect;

// Sovereign Meet Types
export type Meeting = typeof meetings.$inferSelect;
export type MeetingParticipant = typeof meetingParticipants.$inferSelect;

// =========================================================
// CLIENTS & PAYMENTS SYSTEM (CRM LITE & PAYMENT BRIDGE)
// =========================================================

export const clientStatusEnum = pgEnum("client_status", [
  "lead",         // Registered interest
  "negotiating",  // In conversation / Payment Link Sent
  "closed_won",   // Paid / Active
  "closed_lost",  // Rejected / Ghosted
  "churned",       // Former client
  "archived",      // Lost / Inactive
  "nurturing"      // Not ready / Following up
]);

export const paymentMethodEnum = pgEnum("payment_method", [
  "crypto",
  "wire"
]);

export const transactionStatusEnum = pgEnum("transaction_status", [
  "pending",
  "processing",
  "completed",
  "failed",
  "refunded",
  "rejected",
  "on_hold"
]);

// 1. CLIENTS (CRM IDENTITY)
export const clients = pgTable("clients", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 255 }), // Link to platform user (optional initially)
  email: varchar("email", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 50 }),
  whatsapp: varchar("whatsapp", { length: 50 }), // WhatsApp contact number (may differ from phone)
  name: varchar("name", { length: 255 }),
  walletAddress: varchar("wallet_address", { length: 42 }),

  // Segmentation
  source: varchar("source", { length: 50 }).default('manual'), // protocol, founders, manual
  package: varchar("package", { length: 50 }), // starter, pro, enterprise, custom
  status: clientStatusEnum("status").default("lead").notNull(),

  // Metadata
  metadata: jsonb("metadata").default('{}'),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// 2. PAYMENT LINKS (THE BRIDGE)
export const paymentLinks = pgTable("payment_links", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()), // Public ID for URL
  clientId: text("client_id").references(() => clients.id).notNull(),

  // Configuration
  title: varchar("title", { length: 255 }).notNull(), // "Protocol Deployment - Initial Batch"
  description: text("description"),

  // Financials
  amount: decimal("amount", { precision: 18, scale: 2 }).notNull(), // USD
  currency: varchar("currency", { length: 10 }).default("USD").notNull(),

  // Methods Enabled
  methods: jsonb("methods").default(['crypto', 'wire']).notNull(), // Array of enabled methods
  destinationWallet: varchar("destination_wallet", { length: 42 }), // Override for Crypto Payments

  // Lifecycle
  isActive: boolean("is_active").default(true).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),

  createdBy: varchar("created_by", { length: 255 }), // Admin who created it
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// 3. TRANSACTIONS (VALUE TRANSFER)
export const transactions = pgTable("transactions", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  linkId: text("link_id").references(() => paymentLinks.id), // Optional: could be direct without link
  clientId: text("client_id").references(() => clients.id),

  amount: decimal("amount", { precision: 18, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 10 }).default("USD").notNull(),

  method: paymentMethodEnum("method").notNull(),
  status: transactionStatusEnum("status").default("pending").notNull(),

  // Proof of Payment
  processedAt: timestamp("processed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  linkStatusIdx: uniqueIndex("tx_link_status_idx").on(t.linkId, t.status)
}));

export const clientsRelations = relations(clients, ({ many }) => ({
  paymentLinks: many(paymentLinks),
  transactions: many(transactions)
}));

export const paymentLinksRelations = relations(paymentLinks, ({ one, many }) => ({
  client: one(clients, {
    fields: [paymentLinks.clientId],
    references: [clients.id]
  }),
  transactions: many(transactions)
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  client: one(clients, {
    fields: [transactions.clientId],
    references: [clients.id]
  }),
  paymentLink: one(paymentLinks, {
    fields: [transactions.linkId],
    references: [paymentLinks.id]
  })
}));

// 4.5. BUYBACK REQUESTS (EARLY EXIT)
export const buybackRequests = pgTable("buyback_requests", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  projectId: integer("project_id").references(() => projects.id).notNull(),
  wallet: varchar("wallet", { length: 255 }).notNull(),
  amountRequested: varchar("amount_requested", { length: 255 }),
  reason: text("reason"),
  status: varchar("status", { length: 50 }).default('PENDING').notNull(), // PENDING, UNDER_REVIEW, APPROVED, REJECTED, COMPLETED
  adminNotes: text("admin_notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  resolvedAt: timestamp("resolved_at")
});

export const buybackRequestsRelations = relations(buybackRequests, ({ one }) => ({
  project: one(projects, {
    fields: [buybackRequests.projectId],
    references: [projects.id]
  })
}));

// 5. PURCHASES (FOR TG MINIAPP & EMBEDDED PAYMENTS)
export const purchases = pgTable("purchases", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: varchar("user_id", { length: 255 }).references(() => users.id).notNull(),
  projectId: integer("project_id").references(() => projects.id).notNull(),

  amount: decimal("amount", { precision: 18, scale: 6 }).notNull(),
  currency: varchar("currency", { length: 10 }).default("USD").notNull(),

  paymentMethod: varchar("payment_method", { length: 20 }).notNull(), // 'crypto', 'wire'
  status: transactionStatusEnum("status").default('pending').notNull(),

  purchaseId: varchar("purchase_id", { length: 255 }).notNull().unique(), // External reference
  idempotencyKey: varchar("idempotency_key", { length: 255 }).notNull().unique(),

  thirdwebSessionId: varchar("thirdweb_session_id", { length: 255 }),

  metadata: jsonb("metadata").default({}),
  
  // V3: Legal-Tech & Integrity Proofs
  tokenId: varchar("token_id", { length: 255 }),      // On-chain NFT ID
  agreementHash: text("agreement_hash"),            // SHA-256 integrity hash
  agreementId: varchar("agreement_id", { length: 255 }), // Unique readable agreement ref
  transactionHash: varchar("transaction_hash", { length: 66 }), // Blockchain TX hash
  legalPortalUrl: text("legal_portal_url"),         // Direct link to certificate

  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// 6. SOW TEMPLATES
export const sowTemplates = pgTable("sow_templates", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  tier: varchar("tier", { length: 50 }).notNull(), // TIER_1, TIER_2, TIER_3
  name: varchar("name", { length: 255 }).notNull(),
  content: text("content").notNull(),
  variables: jsonb("variables").default('[]'),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type SOWTemplate = typeof sowTemplates.$inferSelect;

// ── Telegram Bridge Tables ──────────────────────────────────────────────────

/**
 * telegram_bindings — links Telegram user IDs to wallet addresses.
 * 
 * ⚠️  Do NOT store usernames or Telegram tokens here.
 *     This is identity-only, not auth-critical storage.
 * 
 * `source` is reserved for future multi-platform support (Discord, Farcaster…)
 */
export const telegramBindings = pgTable("telegram_bindings", {
  id: uuid("id").primaryKey().defaultRandom(),
  telegramUserId: text("telegram_user_id").notNull().unique(),
  walletAddress: text("wallet_address").notNull(),
  source: text("source").notNull().default("telegram"), // future: 'discord', 'farcaster'
  activeOrganizationId: varchar("active_organization_id", { length: 256 }).references(() => projects.slug, { onDelete: 'set null' }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
});

export type TelegramBinding = typeof telegramBindings.$inferSelect;

/**
 * nexus_telegram_invites — audit and persistence for Magic Link invites.
 */
export const nexusTelegramInvites = pgTable("nexus_telegram_invites", {
  id: varchar("id", { length: 255 }).primaryKey(),
  collaboratorId: integer("collaborator_id").notNull(), // FK to nexus_collaborators
  tokenHash: varchar("token_hash", { length: 255 }).notNull().unique(),
  createdByIdentityId: integer("created_by_identity_id").notNull(),
  status: varchar("status", { length: 32 }).notNull().default("PENDING"), // PENDING, CONSUMED, EXPIRED, REVOKED
  expiresAt: timestamp("expires_at").notNull(),
  consumedAt: timestamp("consumed_at"),
  consumedByTelegramUserId: varchar("consumed_by_telegram_user_id", { length: 64 }),
  revokedAt: timestamp("revoked_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type NexusTelegramInvite = typeof nexusTelegramInvites.$inferSelect;
/**
 * pbox_balances — off-chain PBOX token accounting per wallet.
 *
 * Fields:
 *   total_earned — cumulative PBOX from all gamification events
 *   reserved     — PBOX locked for pending claim requests (not yet on-chain)
 *   claimed      — PBOX already moved on-chain via claim flow
 *
 * Available balance = total_earned - reserved - claimed
 */
export const pboxBalances = pgTable("pbox_balances", {
  walletAddress: text("wallet_address").primaryKey(),
  totalEarned: integer("total_earned").notNull().default(0),
  reserved: integer("reserved").notNull().default(0),   // pending claim
  claimed: integer("claimed").notNull().default(0),     // settled on-chain
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type PboxBalance = typeof pboxBalances.$inferSelect;

/**
 * pbox_ledger_entries — ledger append-only e idempotente del saldo PBOX.
 * Cada cambio de `pbox_balances` debe tener su entrada aquí con una
 * `idempotency_key` única (EARN, RESERVE, CLAIM_CONFIRMED, CLAIM_FAILED, ADJUST).
 */
export const pboxLedgerEntries = pgTable("pbox_ledger_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  walletAddress: text("wallet_address").notNull(),
  userId: varchar("user_id", { length: 255 }),
  entryType: text("entry_type").notNull(),
  amount: integer("amount").notNull(),
  source: text("source").notNull(),
  reference: text("reference"),
  idempotencyKey: text("idempotency_key").notNull().unique(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  walletIdx: index("pbox_ledger_entries_wallet_idx").on(t.walletAddress, t.createdAt),
}));

export type PboxLedgerEntry = typeof pboxLedgerEntries.$inferSelect;

/**
 * gamification_action_executions — action-level idempotency log.
 *
 * Primary key = (event_id, trigger_id, action_type) so the same action
 * can never execute twice even during webhook retries or DLQ replays.
 * This enables partial replay (retry specific triggers/actions safely).
 */
export const gamificationActionExecutions = pgTable("gamification_action_executions", {
  eventId: text("event_id").notNull(),
  triggerId: text("trigger_id").notNull(),
  actionType: text("action_type").notNull(),
  userId: text("user_id").notNull(),
  executedAt: timestamp("executed_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  pk: { columns: [t.eventId, t.triggerId, t.actionType] },
}));

export type GamificationActionExecution = typeof gamificationActionExecutions.$inferSelect;
export type Purchase = typeof purchases.$inferSelect;

// =========================================================
// AGORA MARKET (REGULATED LIQUIDITY & BUYBACKS)
// =========================================================

export const listingStatusEnum = pgEnum("listing_status", [
  "ACTIVE",
  "LOCKED",
  "SOLD",
  "CANCELLED",
  "ROFR_PENDING"
]);

export const inventoryStatusEnum = pgEnum("inventory_status", [
  "HELD",
  "LISTED",
  "SOLD"
]);

export const reservationStatusEnum = pgEnum("reservation_status", [
  "ACTIVE",
  "RELEASED",
  "COMPLETED"
]);

export const agoraListings = pgTable("agora_listings", {
  id: uuid("id").defaultRandom().primaryKey(),
  protocolId: integer("protocol_id").references(() => projects.id).notNull(),
  artifactId: varchar("artifact_id", { length: 255 }).notNull(),
  sellerTelegramId: varchar("seller_telegram_id", { length: 255 }).notNull(),
  price: decimal("price", { precision: 24, scale: 8 }).notNull(),
  status: listingStatusEnum("status").default("ACTIVE").notNull(),
  lockedAt: timestamp("locked_at", { withTimezone: true }),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  idempotencyKey: varchar("idempotency_key", { length: 255 }).unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const pandoraBuybackPools = pgTable("pandora_buyback_pools", {
  id: uuid("id").defaultRandom().primaryKey(),
  protocolId: integer("protocol_id").references(() => projects.id).notNull().unique(),
  allocatedCapital: decimal("allocated_capital", { precision: 24, scale: 8 }).notNull(),
  availableCapital: decimal("available_capital", { precision: 24, scale: 8 }).notNull(),
  targetReserveRatio: decimal("target_reserve_ratio", { precision: 5, scale: 4 }).notNull(),
  lastRebalanceAt: timestamp("last_rebalance_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const pandoraInventories = pgTable("pandora_inventories", {
  id: uuid("id").defaultRandom().primaryKey(),
  artifactId: varchar("artifact_id", { length: 255 }).notNull().unique(),
  protocolId: integer("protocol_id").references(() => projects.id).notNull(),
  acquisitionType: varchar("acquisition_type", { length: 50 }).notNull(), // ROFR or EARLY_EXIT
  acquisitionNAV: decimal("acquisition_nav", { precision: 24, scale: 8 }).notNull(),
  acquisitionPrice: decimal("acquisition_price", { precision: 24, scale: 8 }).notNull(),
  acquiredAt: timestamp("acquired_at", { withTimezone: true }).defaultNow().notNull(),
  relistEligibleAt: timestamp("relist_eligible_at", { withTimezone: true }),
  status: inventoryStatusEnum("status").default("HELD").notNull(),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const buybackTransactions = pgTable("buyback_transactions", {
  id: uuid("id").defaultRandom().primaryKey(),
  poolId: uuid("pool_id").references(() => pandoraBuybackPools.id).notNull(),
  listingId: uuid("listing_id").references(() => agoraListings.id), // Nullable for EARLY_EXIT
  artifactId: varchar("artifact_id", { length: 255 }).notNull(),
  amountPaid: decimal("amount_paid", { precision: 24, scale: 8 }).notNull(),
  acquisitionType: varchar("acquisition_type", { length: 50 }).notNull(),
  correlationId: varchar("correlation_id", { length: 255 }),
  processedBy: varchar("processed_by", { length: 255 }),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const protocolNavs = pgTable("protocol_navs", {
  id: uuid("id").defaultRandom().primaryKey(),
  protocolId: integer("protocol_id").references(() => projects.id).notNull(),
  nav: decimal("nav", { precision: 24, scale: 8 }).notNull(),
  treasury: decimal("treasury", { precision: 24, scale: 8 }).notNull(),
  supply: integer("supply").notNull(),
  minPrice: decimal("min_price", { precision: 24, scale: 8 }).notNull(),
  maxPrice: decimal("max_price", { precision: 24, scale: 8 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const buybackReservations = pgTable("buyback_reservations", {
  id: uuid("id").defaultRandom().primaryKey(),
  protocolId: integer("protocol_id").references(() => projects.id).notNull(),
  artifactId: varchar("artifact_id", { length: 255 }).notNull(),
  reservedAmount: decimal("reserved_amount", { precision: 24, scale: 8 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  status: reservationStatusEnum("status").default("ACTIVE").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const actionLogs = pgTable("action_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  correlationId: varchar("correlation_id", { length: 255 }).notNull(),
  actionType: varchar("action_type", { length: 255 }).notNull(),
  protocolId: integer("protocol_id").references(() => projects.id),
  artifactId: varchar("artifact_id", { length: 255 }),
  userId: varchar("user_id", { length: 255 }),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type AgoraListing = typeof agoraListings.$inferSelect;
export type PandoraBuybackPool = typeof pandoraBuybackPools.$inferSelect;
export type PandoraInventory = typeof pandoraInventories.$inferSelect;
export type BuybackTransaction = typeof buybackTransactions.$inferSelect;
export type ProtocolNAV = typeof protocolNavs.$inferSelect;
export type BuybackReservation = typeof buybackReservations.$inferSelect;
export type ActionLog = typeof actionLogs.$inferSelect;

export const configQueueStatusEnum = pgEnum("config_queue_status", [
  "PENDING",
  "EXECUTED",
  "CANCELLED"
]);

export const artifacts = pgTable("artifacts", {
  id: varchar("id", { length: 255 }).primaryKey(),
  ownerId: varchar("owner_id", { length: 255 }).notNull(),
  lastListingCancelledAt: timestamp("last_listing_cancelled_at", { withTimezone: true })
});

export const protocolConfigs = pgTable("protocol_configs", {
  protocolId: integer("protocol_id").references(() => projects.id).primaryKey(),
  feeRate: decimal("fee_rate", { precision: 5, scale: 4 }).default("0.0200").notNull(),
  inventoryMaxRatio: decimal("inventory_max_ratio", { precision: 5, scale: 4 }).default("0.2500").notNull(),
  earlyExitPenalty: decimal("early_exit_penalty", { precision: 5, scale: 4 }).default("0.1500").notNull(), // Default 15% penalty
  buybackAllocationRatio: decimal("buyback_allocation_ratio", { precision: 5, scale: 4 }).default("1.0000").notNull(), // Default 100% of availableBuybackPool
  settlementPaused: boolean("settlement_paused").default(false).notNull(),
  marketPhase: marketPhaseEnum("market_phase").default("funding").notNull(),
  readySince: timestamp("ready_since", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  updatedBy: varchar("updated_by", { length: 255 })
});

export const protocolConfigQueues = pgTable("protocol_config_queues", {
  id: uuid("id").defaultRandom().primaryKey(),
  protocolId: integer("protocol_id").references(() => projects.id).notNull(),
  proposedFeeRate: decimal("proposed_fee_rate", { precision: 5, scale: 4 }),
  proposedInventoryMaxRatio: decimal("proposed_inventory_max_ratio", { precision: 5, scale: 4 }),
  proposedEarlyExitPenalty: decimal("proposed_early_exit_penalty", { precision: 5, scale: 4 }),
  proposedBuybackAllocationRatio: decimal("proposed_buyback_allocation_ratio", { precision: 5, scale: 4 }),
  proposedSettlementPaused: boolean("proposed_settlement_paused"),
  effectiveAt: timestamp("effective_at", { withTimezone: true }).notNull(),
  status: configQueueStatusEnum("status").default("PENDING").notNull(),
  proposedBy: varchar("proposed_by", { length: 255 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull()
});

export type Artifact = typeof artifacts.$inferSelect;
export type ProtocolConfig = typeof protocolConfigs.$inferSelect;
export type ProtocolConfigQueue = typeof protocolConfigQueues.$inferSelect;

// --- DEPLOYMENT JOBS TABLE ---
// Queue for asynchronous contract deployments
export const deploymentJobs = pgTable("deployment_jobs", {
  id: serial("id").primaryKey(),
  projectSlug: varchar("project_slug", { length: 256 }).notNull().references(() => projects.slug),
  status: deploymentJobStatusEnum("status").default("pending").notNull(),
  step: varchar("step", { length: 100 }).default("queued"), // e.g., "broadcasting", "mining", "wiring"
  network: varchar("network", { length: 50 }).notNull(),
  config: jsonb("config").notNull(), // W2EConfig
  result: jsonb("result"), // Addresses and hashes
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
});

// --- PROTOCOL KERNEL TABLES ---

// Root aggregate: one row per protocol deployment runtime
export const protocolRuntimes = pgTable("protocol_runtimes", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  lifecycle: protocolLifecycleEnum("lifecycle").default("QUEUED").notNull(),
  protocolVersion: integer("protocol_version").notNull().default(1),
  runtimeVersion: varchar("runtime_version", { length: 50 }),
  engineVersion: varchar("engine_version", { length: 50 }),
  environment: blockchainEnvironmentEnum("environment").notNull(),
  salt: varchar("salt", { length: 128 }),
  factoryAddress: varchar("factory_address", { length: 256 }),
  creatorWallet: varchar("creator_wallet", { length: 128 }),
  retryCount: integer("retry_count").default(0).notNull(),
  lastError: text("last_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
});

// Deployed artifacts (contracts, NFT collections, IPFS, ZK proofs, subgraphs, etc.)
export const protocolArtifacts = pgTable("protocol_artifacts", {
  id: serial("id").primaryKey(),
  runtimeId: integer("runtime_id").notNull().references(() => protocolRuntimes.id),
  role: varchar("role", { length: 100 }).notNull(),
  address: varchar("address", { length: 256 }),
  transactionHash: varchar("transaction_hash", { length: 256 }),
  deployedAt: timestamp("deployed_at", { withTimezone: true }),
  artifactType: varchar("artifact_type", { length: 100 }),
  metadata: jsonb("metadata").default({}),
});

// SQL-queryable protocol capabilities (for Marketplace queries)
export const protocolCapabilities = pgTable("protocol_capabilities", {
  id: serial("id").primaryKey(),
  runtimeId: integer("runtime_id").notNull().references(() => protocolRuntimes.id),
  capability: protocolCapabilityEnum("capability").notNull(),
  enabledAt: timestamp("enabled_at", { withTimezone: true }).defaultNow().notNull(),
  metadata: jsonb("metadata").default({}),
});

// Event-sourced timeline: every state transition produces one row
export const protocolTimelineEvents = pgTable("protocol_timeline_events", {
  id: serial("id").primaryKey(),
  runtimeId: integer("runtime_id").notNull().references(() => protocolRuntimes.id),
  fromState: protocolLifecycleEnum("from_state"),
  toState: protocolLifecycleEnum("to_state").notNull(),
  action: varchar("action", { length: 100 }).notNull(),
  durationMs: integer("duration_ms"),
  gasUsed: varchar("gas_used", { length: 100 }),
  effectiveGasPrice: varchar("effective_gas_price", { length: 100 }),
  blockNumber: integer("block_number"),
  confirmations: integer("confirmations"),
  txHash: varchar("tx_hash", { length: 256 }),
  rpcLatencyMs: integer("rpc_latency_ms"),
  metadata: jsonb("metadata").default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// Immutable compliance trail: never deleted, never updated
export const protocolAuditLogs = pgTable("protocol_audit_logs", {
  id: serial("id").primaryKey(),
  runtimeId: integer("runtime_id").notNull().references(() => protocolRuntimes.id),
  action: varchar("action", { length: 100 }).notNull(),
  actor: auditActorEnum("actor").notNull(),
  actorId: varchar("actor_id", { length: 256 }),
  metadata: jsonb("metadata").default({}),
  ipAddress: varchar("ip_address", { length: 50 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// Concurrency guard: one active deployment at a time (runtime_id is unique)
export const protocolRuntimeLocks = pgTable("protocol_runtime_locks", {
  id: serial("id").primaryKey(),
  runtimeId: integer("runtime_id").notNull().references(() => protocolRuntimes.id).unique(),
  workerId: varchar("worker_id", { length: 256 }).notNull(),
  acquiredAt: timestamp("acquired_at", { withTimezone: true }).defaultNow().notNull(),
  heartbeatAt: timestamp("heartbeat_at", { withTimezone: true }).defaultNow().notNull(),
  releasedAt: timestamp("released_at", { withTimezone: true }),
});

// Fast resume checkpoints: read latest instead of replaying full timeline
export const protocolCheckpoints = pgTable("protocol_checkpoints", {
  id: serial("id").primaryKey(),
  runtimeId: integer("runtime_id").notNull().references(() => protocolRuntimes.id),
  checkpoint: varchar("checkpoint", { length: 100 }).notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }).defaultNow().notNull(),
  metadata: jsonb("metadata").default({}),
});

// Semantic versioning registry
export const protocolVersions = pgTable("protocol_versions", {
  id: serial("id").primaryKey(),
  semanticVersion: varchar("semantic_version", { length: 50 }).notNull().unique(),
  migration: text("migration"),
  compatibility: jsonb("compatibility").default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// --- NEWSLETTER SUBSCRIPTIONS (Unified in Neon/Railway) ---
export const newsletterSubscribers = pgTable("newsletter_subscribers", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  phone: varchar("phone", { length: 50 }),
  source: varchar("source", { length: 100 }).default("unknown"),
  tags: jsonb("tags").default([]).notNull(),
  language: varchar("language", { length: 10 }).default("es"),
  metadata: jsonb("metadata").default({}),
  isConfirmed: boolean("is_confirmed").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type NewsletterSubscriber = typeof newsletterSubscribers.$inferSelect;

// --- MARKETING / GROWTH OS TABLES ---

export const marketingLeadStatusEnum = pgEnum("marketing_lead_status", [
  "active",
  "whitelisted",
  "converted",
  "new",
  "NEW",
  "bounced",
  "unsubscribed",
  "scheduled",
  "no_show",
  "cancelled",
  "hot",
  "cold",
  "frio",
  "archived",
  "nurturing",
  "on_hold"
]);

export const marketingLeadIntentEnum = pgEnum("marketing_lead_intent", [
  "invest",
  "explore",
  "whitelist",
  "earn",
  "other"
]);

export const ownerContextEnum = pgEnum("owner_context", ["pandora", "client"]);

export const marketingLeadScopeEnum = pgEnum("marketing_lead_scope", ["b2b", "b2c"]);
export const marketingLeadQualityEnum = pgEnum("marketing_lead_quality", ["low", "medium", "high"]);


/**
 * marketing_identities — Unified identity layer to link fingerprints, wallets, and emails.
 */
export const marketingIdentities = pgTable("marketing_identities", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: varchar("user_id", { length: 255 }).references(() => users.id), // Link to core user if/when registered
  
  fingerprint: varchar("fingerprint", { length: 255 }), // Anonymous device ID
  walletAddress: varchar("wallet_address", { length: 42 }), // Web3 ID
  email: varchar("email", { length: 255 }), // Web2 ID
  phone: varchar("phone", { length: 255 }), // WhatsApp/SMS ID
  telegramId: varchar("telegram_id", { length: 255 }), // Social ID
  
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  fingerprintIdx: uniqueIndex("identities_fingerprint_idx").on(t.fingerprint),
  walletIdx: index("identities_wallet_idx").on(t.walletAddress),
  emailIdx: index("identities_email_idx").on(t.email),
  phoneIdx: index("identities_phone_idx").on(t.phone),
  telegramIdx: index("identities_telegram_idx").on(t.telegramId),
}));

/**
 * marketing_leads — Multi-tenant lead storage.
 * Links to global 'users' if already registered, otherwise identity is email-based.
 */
export const marketingLeads = pgTable("marketing_leads", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: varchar("user_id", { length: 255 }).references(() => users.id),
  projectId: integer("project_id").references(() => projects.id).notNull(),
  
  ownerContext: ownerContextEnum("owner_context").default("client").notNull(),
  scope: marketingLeadScopeEnum("scope").default("b2c").notNull(),
  identityId: uuid("identity_id").references(() => marketingIdentities.id), // Unified ID
  leadType: varchar("lead_type", { length: 100 }).default("user_prospect"), // e.g., founder, investor, buyer
  
  email: varchar("email", { length: 255 }), // Nullable for anonymous silent capture
  name: varchar("name", { length: 255 }),
  phoneNumber: varchar("phone_number", { length: 50 }), // Added for WhatsApp support
  walletAddress: varchar("wallet_address", { length: 42 }), // Web3 Identity
  fingerprint: varchar("fingerprint", { length: 255 }), // Device tracking
  identityHash: varchar("identity_hash", { length: 255 }), // Multi-id deduplication (email|wallet|fingerprint)
  origin: varchar("origin", { length: 512 }), // Where the lead came from
  referrer: varchar("referrer", { length: 255 }), // Affiliate/Inviter ID
  
  status: marketingLeadStatusEnum("status").default("active").notNull(),
  intent: marketingLeadIntentEnum("intent").default("explore").notNull(),
  source: varchar("source", { length: 255 }), // Tracked from URL or form
  contactContext: jsonb("contact_context").default({}), // Stateful context from Golden Links/Sessions
  score: integer("score").default(0).notNull(),
  quality: marketingLeadQualityEnum("quality").default("low").notNull(),
  
  metadata: jsonb("metadata").default({}).notNull(),
  consent: boolean("consent").default(false).notNull(),

  // Financial Forecasting (Pro Scale)
  conversionValue: decimal("conversion_value", { precision: 12, scale: 2 }),
  probability: integer("probability"), // 0-100
  expectedCloseDate: timestamp("expected_close_date", { withTimezone: true }),
  
  lastAction: varchar("last_action", { length: 100 }), // Denormalized for performance

  /** Responsable comercial (colaborador de Nexus). */
  ownerCollaboratorId: integer("owner_collaborator_id").references(() => nexusCollaborators.id, { onDelete: "set null" }),
  /** Próximo paso concreto y cuándo toca. Es lo que convierte el CRM en operación. */
  nextStep: varchar("next_step", { length: 255 }),
  nextStepDueAt: timestamp("next_step_due_at", { withTimezone: true }),
  
  lastEngagementAt: timestamp("last_engaged_at", { withTimezone: true }),
  isDeleted: boolean("is_deleted").default(false).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),

  // ── Platform OS v3: Product Context (Phase 1) ──────────────────────────────
  // productFamily: Which product family this lead belongs to
  // INFRASTRUCTURE | GROWTH_OS | CAPITAL | FOUNDATION
  productFamily: varchar("product_family", { length: 50 }).default("INFRASTRUCTURE").notNull(),

  // product: Specific product the lead is interested in
  // TOKENIZATION | RWA | SPV | HERMES | MEDIA_CO | CRM_STANDALONE
  product: varchar("product", { length: 50 }).default("TOKENIZATION").notNull(),

  // crmStage: Commercial pipeline stage (CRM ends here, infra picks up at Closed Won)
  // LEAD | QUALIFIED | ASSESSMENT | PROPOSAL | CLOSED_WON | CLOSED_LOST
  crmStage: varchar("crm_stage", { length: 50 }).default("LEAD").notNull(),
}, (t) => ({
  /**
   * Deduplicación de leads. **Estos índices ya existen en producción y no
   * estaban en el schema**: cualquier entorno creado sólo con las migraciones no
   * los tenía, así que `syncBookingPipeline` fallaba su `onConflictDoUpdate`
   * (error sólo logueado → cita sin lead) y el upsert por identidad no tenía
   * constraint que lo respaldara.
   *
   * `unique(project_id, email)` y `unique(project_id, identity_hash)` son
   * índices únicos en la DB real (verificado con `pg_indexes`), por eso se
   * declaran como `uniqueIndex` y con el nombre exacto que ya tienen.
   */
  projectEmailIdx: uniqueIndex("marketing_leads_project_email_idx").on(t.projectId, t.email),
  projectIdentityIdx: uniqueIndex("leads_project_identity_idx").on(t.projectId, t.identityHash),
  isDeletedIdx: index("marketing_leads_is_deleted_idx").on(t.isDeleted),
}));

export const commercialOrderStatusEnum = pgEnum("commercial_order_status", [
  'PENDING_PAYMENT',
  'PENDING_APPROVAL',
  'PAID',
  'PROVISIONING',
  'PROVISIONED',
  'REJECTED',
  'CANCELLED'
]);

export const commercialOrders = pgTable("commercial_orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  leadId: uuid("lead_id").references(() => marketingLeads.id).notNull(),
  
  currency: varchar("currency", { length: 10 }).default('USD').notNull(),
  totalAmount: decimal("total_amount", { precision: 18, scale: 2 }).notNull(),
  
  status: commercialOrderStatusEnum("status").default('PENDING_PAYMENT').notNull(),
  
  requestedOrgName: varchar("requested_org_name", { length: 255 }).notNull(),
  requestedOrgSlug: varchar("requested_org_slug", { length: 255 }).notNull(),
  
  idempotencyKey: varchar("idempotency_key", { length: 255 }).notNull().unique(),
  
  verifiedBy: varchar("verified_by", { length: 255 }),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  
  provisionedProjectId: integer("provisioned_project_id").references(() => projects.id),
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  // Partial index to prevent multiple active orders per lead
  activeOrderIdx: uniqueIndex("commercial_orders_active_idx").on(t.leadId).where(sql`status IN ('PENDING_PAYMENT', 'PENDING_APPROVAL', 'PAID', 'PROVISIONING')`),
}));

export const commercialOrderLines = pgTable("commercial_order_lines", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id").references(() => commercialOrders.id).notNull(),
  
  productKey: varchar("product_key", { length: 50 }).notNull(),
  priceVersion: varchar("price_version", { length: 50 }).notNull(),
  unitPrice: decimal("unit_price", { precision: 18, scale: 2 }).notNull(),
  
  metadata: jsonb("metadata").default({}), 
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * marketing_lead_events — Immutable log of lead interactions.
 * Powers the Event System and Analytics.
 */
export const marketingLeadEvents = pgTable("marketing_lead_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  leadId: uuid("lead_id").references(() => marketingLeads.id).notNull(),
  type: varchar("type", { length: 100 }).notNull(), // signup, whitelist_approved, converted...
  semanticHash: varchar("semantic_hash", { length: 64 }).unique(
    // En producción existe como UNIQUE CONSTRAINT con este nombre (verificado con
    // `\d marketing_lead_events`). Es la garantía del `on conflict (semantic_hash)`
    // de los crons `lead-sla` y `growth-followups`; sin declararlo, un entorno
    // nuevo quedaba sin idempotencia.
    "marketing_lead_events_semantic_hash_key",
  ), // Content-based de-duplication hash
  payload: jsonb("payload").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  leadIdx: index("event_lead_idx").on(t.leadId),
  hashIdx: index("event_hash_idx").on(t.semanticHash),
}));


/**
 * marketing_reward_logs — Idempotency log for rewards system.
 * Prevents double-awarding XP/Credits for the same marketing event.
 */
export const marketingRewardLogs = pgTable("marketing_reward_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: varchar("user_id", { length: 255 }).notNull().references(() => users.id),
  leadId: uuid("lead_id").notNull().references(() => marketingLeads.id),
  eventId: uuid("event_id").notNull().references(() => marketingLeadEvents.id),
  
  rewardType: varchar("reward_type", { length: 50 }).notNull(), // 'XP' | 'CREDITS' | 'PBOX'
  amount: integer("amount").notNull(),
  
  processedAt: timestamp("processed_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  // CRITICAL: Prevent double reward for the same event per user
  uniqueUserEventReward: uniqueIndex("marketing_reward_unique_idx").on(t.userId, t.eventId, t.rewardType),
}));


/**
 * growth_actions_log — Audit log for growth engine decisions.
 */
export const growthActionsLog = pgTable("growth_actions_log", {
  id: uuid("id").defaultRandom().primaryKey(),
  leadId: uuid("lead_id").references(() => marketingLeads.id).notNull(),
  ruleId: varchar("rule_id", { length: 100 }).notNull(),
  ruleCondition: text("rule_condition"), // The 'why' behind the decision
  actionType: varchar("action_type", { length: 100 }).notNull(),
  status: varchar("status", { length: 50 }).default('pending').notNull(), // pending, completed, failed
  
  inputSnapshot: jsonb("input_snapshot"), // State of lead at decision time
  metadata: jsonb("metadata").default({}).notNull(),
  executedAt: timestamp("executed_at", { withTimezone: true }).defaultNow().notNull(),
  executionTimeMs: integer("execution_time_ms"),
});


/**
 * marketing_lead_attributions — Relationship between leads and projects.
 * Supports many-to-many attribution with confidence scoring.
 */
export const marketingLeadAttributions = pgTable("marketing_lead_attributions", {
  id: serial("id").primaryKey(),
  leadId: uuid("lead_id").references(() => marketingLeads.id).notNull(),
  projectId: integer("project_id").references(() => projects.id).notNull(),
  
  attributionType: leadAttributionTypeEnum("attribution_type").default("shared").notNull(),
  attributionMethod: leadAttributionMethodEnum("attribution_method").notNull(),
  confidenceScore: decimal("confidence_score", { precision: 3, scale: 2 }).notNull(), // 0.00 to 1.00
  
  attributedAt: timestamp("attributed_at", { withTimezone: true }).defaultNow().notNull(),
  metadata: jsonb("metadata").default({}).notNull(),
}, (t) => ({
  uniqueLeadProject: uniqueIndex("marketing_lead_project_unique_idx").on(t.leadId, t.projectId),
  leadIdx: index("attribution_lead_idx").on(t.leadId),
  projectIdx: index("attribution_project_idx").on(t.projectId),
}));


/**
 * marketing_attribution_touches — Multi-touch attribution log.
 */
export const marketingAttributionTouches = pgTable("marketing_attribution_touches", {
  id: uuid("id").defaultRandom().primaryKey(),
  leadId: uuid("lead_id").references(() => marketingLeads.id).notNull(),
  campaignId: integer("campaign_id").references(() => campaigns.id), // Nullable for direct/organic
  
  touchType: varchar("touch_type", { length: 100 }).notNull(), // landing_page, whatsapp_click, form_submit...
  weight: decimal("weight", { precision: 5, scale: 2 }).default("1.00").notNull(),
  metadata: jsonb("metadata").default({}).notNull(),
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  leadIdx: index("touch_lead_idx").on(t.leadId),
  campaignIdx: index("touch_campaign_idx").on(t.campaignId),
}));


export type DeploymentJob = typeof deploymentJobs.$inferSelect;
export type MarketingLead = typeof marketingLeads.$inferSelect;
export type MarketingLeadEvent = typeof marketingLeadEvents.$inferSelect;
export type MarketingRewardLog = typeof marketingRewardLogs.$inferSelect;
export type MarketingLeadAttribution = typeof marketingLeadAttributions.$inferSelect;
export type MarketingIdentity = typeof marketingIdentities.$inferSelect;
export type MarketingAttributionTouch = typeof marketingAttributionTouches.$inferSelect;



export const governanceProposalsRelations = relations(governanceProposals, ({ many }) => ({
  votes: many(governanceVotes),
}));

export const governanceVotesRelations = relations(governanceVotes, ({ one }) => ({
  proposal: one(governanceProposals, {
    fields: [governanceVotes.proposalId],
    references: [governanceProposals.proposalId],
  }),
}));

export const marketingLeadsRelations = relations(marketingLeads, ({ many, one }) => ({
  attributions: many(marketingLeadAttributions),
  events: many(marketingLeadEvents),
  growthActions: many(growthActionsLog),
  project: one(projects, {
    fields: [marketingLeads.projectId],
    references: [projects.id],
  }),
  identity: one(marketingIdentities, {
    fields: [marketingLeads.identityId],
    references: [marketingIdentities.id],
  }),
}));

export const marketingLeadAttributionsRelations = relations(marketingLeadAttributions, ({ one }) => ({
  lead: one(marketingLeads, {
    fields: [marketingLeadAttributions.leadId],
    references: [marketingLeads.id],
  }),
  project: one(projects, {
    fields: [marketingLeadAttributions.projectId],
    references: [projects.id],
  }),
}));

export const marketingIdentitiesRelations = relations(marketingIdentities, ({ one, many }) => ({
  user: one(users, {
    fields: [marketingIdentities.userId],
    references: [users.id],
  }),
  leads: many(marketingLeads),
}));

export const marketingAttributionTouchesRelations = relations(marketingAttributionTouches, ({ one }) => ({
  lead: one(marketingLeads, {
    fields: [marketingAttributionTouches.leadId],
    references: [marketingLeads.id],
  }),
  campaign: one(campaigns, {
    fields: [marketingAttributionTouches.campaignId],
    references: [campaigns.id],
  }),
}));

// =========================================================
// CANONICAL MARKETING & DEMAND ENGINE TABLES (v3.0)
// =========================================================

export const campaignSourceEnum = pgEnum("campaign_source", [
  "whatsapp",
  "demand_engine",
  "manual"
]);

export const campaignStatusEnum = pgEnum("campaign_status", [
  "active",
  "paused",
  "completed",
  "archived"
]);

export const campaignTypeEnum = pgEnum("campaign_type", ["protocol_acquisition", "user_acquisition"]);

export const campaignScopeEnum = pgEnum("campaign_scope", ["b2b", "b2c"]);

export const demandDrafts = pgTable("demand_drafts", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id).notNull(),
  
  // Content DNA
  hook: text("hook").notNull(),
  script: text("script").notNull(),
  cta: text("cta").notNull(),
  fullContent: text("full_content").notNull(),
  
  // Strategy Attributes
  angle: varchar("angle", { length: 100 }),    // Scarcity, Authority, curiosity...
  emotion: varchar("emotion", { length: 100 }),  // FOMO, Greed, Trust...
  mechanism: varchar("mechanism", { length: 255 }), // How it works (The Big Secret, The New Way...)
  
  status: varchar("status", { length: 20 }).default('draft').notNull(), // draft, campaign_ready
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const campaigns = pgTable("campaigns", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id).notNull(),
  draftId: integer("draft_id").references(() => demandDrafts.id),
  
  ownerContext: ownerContextEnum("owner_context").default("client").notNull(),
  campaignType: campaignTypeEnum("campaign_type").default("user_acquisition").notNull(),
  scope: campaignScopeEnum("scope").default("b2c").notNull(),
  
  name: varchar("name", { length: 255 }).notNull(),
  source: campaignSourceEnum("source").default("manual").notNull(),
  type: varchar("type", { length: 50 }).default("conversion").notNull(), // conversion, awareness, etc.
  platform: varchar("platform", { length: 50 }), // instagram, tiktok, twitter, multi
  
  status: campaignStatusEnum("status").default("active").notNull(),
  
  budget: decimal("budget", { precision: 18, scale: 2 }),
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const demandEvents = pgTable("demand_events", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id").references(() => campaigns.id).notNull(),
  
  eventType: varchar("event_type", { length: 50 }).notNull(), // impression, click, lead, purchase
  value: decimal("value", { precision: 18, scale: 2 }),      // Monetary value for ROI
  source: varchar("source", { length: 50 }).default("shortlink").notNull(), // link, qr, manual
  
  metadata: jsonb("metadata").default({}),
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const campaignStats = pgTable("campaign_stats", {
  campaignId: integer("campaign_id").references(() => campaigns.id).primaryKey(),
  
  impressions: integer("impressions").default(0).notNull(),
  clicks: integer("clicks").default(0).notNull(),
  leads: integer("leads").default(0).notNull(),
  purchases: integer("purchases").default(0).notNull(),
  revenue: decimal("revenue", { precision: 18, scale: 2 }).default("0").notNull(),
  score: decimal("score", { precision: 5, scale: 1 }).default("0").notNull(),
  
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// Relationships
export const demandDraftsRelations = relations(demandDrafts, ({ many, one }) => ({
  campaigns: many(campaigns),
  project: one(projects, {
    fields: [demandDrafts.projectId],
    references: [projects.id],
  }),
}));

export const campaignsRelations = relations(campaigns, ({ one, many }) => ({
  draft: one(demandDrafts, {
    fields: [campaigns.draftId],
    references: [demandDrafts.id],
  }),
  project: one(projects, {
    fields: [campaigns.projectId],
    references: [projects.id],
  }),
  events: many(demandEvents),
  stats: one(campaignStats, {
    fields: [campaigns.id],
    references: [campaignStats.campaignId],
  }),
}));

export const demandEventsRelations = relations(demandEvents, ({ one }) => ({
  campaign: one(campaigns, {
    fields: [demandEvents.campaignId],
    references: [campaigns.id],
  }),
}));

// Types
export type DemandDraft = typeof demandDrafts.$inferSelect;
export type Campaign = typeof campaigns.$inferSelect;
export type DemandEvent = typeof demandEvents.$inferSelect;
export type CampaignStat = typeof campaignStats.$inferSelect;

// =========================================================
// DAO INTENT VOTING TABLE (Social voting before on-chain)
// =========================================================

export const intentVotes = pgTable("intent_votes", {
    id: serial("id").primaryKey(),
    proposalId: varchar("proposal_id", { length: 255 }).notNull(),
    voterAddress: varchar("voter_address", { length: 42 }).notNull(),
    
    // Support: 1=For, 0=Against, 2=Abstain
    support: integer("support").notNull(),
    
    // Optional reason for vote
    reason: text("reason"),
    
    // Timestamp
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    
    // Composite unique: same voter can only vote once per proposal
    // But we keep it simple: one vote per (proposal, voter) = one row
}, (table) => ({
    uniqueVote: uniqueIndex("unique_proposal_voter").on(table.proposalId, table.voterAddress),
    proposalIdx: index("intent_votes_proposal_idx").on(table.proposalId),
    voterIdx: index("intent_votes_voter_idx").on(table.voterAddress),
}));

export type IntentVote = typeof intentVotes.$inferSelect;

// =========================================================
// PANDORAS AMBASSADORS (REALTORS) SYSTEM
// =========================================================

export const ambassadorOriginEnum = pgEnum("ambassador_origin", [
  "pandoras",
  "snarai",
  "aztecas"
]);

export const ambassadorStatusEnum = pgEnum("ambassador_status", [
  "APPLIED",
  "FOUNDER",
  "TRAINING",
  "ACCREDITED",
  "SUSPENDED"
]);

export const ambassadorRoleEnum = pgEnum("ambassador_role", [
  "GROWTH_PARTNER",
  "SENIOR_PARTNER",
  "INSTITUTIONAL_PARTNER",
  "INTERNAL"
]);

export const commissionTypeEnum = pgEnum("commission_type", [
  "DIRECT_SALE_4",
  "RESIDUAL_YIELD_1",
  "DIRECT_SALE", // Generic dynamic sale
  "MANAGER_OVERRIDE" // Manager dynamic sale
]);

export const commissionStatusEnum = pgEnum("commission_status", [
  "pending",
  "qualified",
  "reserved",
  "invested",
  "approved",
  "paid",
  "cancelled"
]);

export const ambassadors = pgTable("ambassadors", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: integer("project_id").references(() => projects.id), // Link ambassador directly to a project
  referralCode: varchar("referral_code", { length: 255 }).notNull().unique(), // e.g. MARIO-123
  walletAddress: varchar("wallet_address", { length: 42 }), // Web3 ID
  
  // KYC / Contact
  fullName: varchar("full_name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  phone: varchar("phone", { length: 50 }),
  socialUrl: varchar("social_url", { length: 255 }), // LinkedIn / Instagram
  
  // Verification
  emailVerified: boolean("email_verified").default(false).notNull(),
  verificationToken: varchar("verification_token", { length: 6 }),
  verificationExpiresAt: timestamp("verification_expires_at", { withTimezone: true }),
  
  // Track where they came from
  origin: ambassadorOriginEnum("origin").default("pandoras").notNull(),
  status: ambassadorStatusEnum("status").default("FOUNDER").notNull(),
  role: ambassadorRoleEnum("role").default("GROWTH_PARTNER").notNull(),
  managerId: uuid("manager_id"), // Self-referencing link to PSM

  
  // Activation
  activationStep: integer("activation_step").default(0).notNull(),
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const ambassadorClients = pgTable("ambassador_clients", {
  id: uuid("id").defaultRandom().primaryKey(),
  ambassadorId: uuid("ambassador_id").notNull(),
  clientWallet: varchar("client_wallet", { length: 42 }).notNull().unique(), // The investor
  
  linkedAt: timestamp("linked_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  // console.log("t in ambassadorClients is:", typeof t, t);
  return {
    // ambassadorIdx: index("ambassador_clients_amb_idx").on(t.ambassadorId),
  };
});

export const ambassadorCommissions = pgTable("ambassador_commissions", {
  id: uuid("id").defaultRandom().primaryKey(),
  ambassadorId: uuid("ambassador_id").references(() => ambassadors.id).notNull(),
  clientWallet: varchar("client_wallet", { length: 42 }).notNull(),
  
  amountUsdc: decimal("amount_usdc", { precision: 18, scale: 6 }).notNull(),
  type: commissionTypeEnum("type").notNull(), // DIRECT_SALE_4 or RESIDUAL_YIELD_1
  status: commissionStatusEnum("status").default("pending").notNull(),
  
  // Link to the purchase or distribution batch
  sourceTxHash: varchar("source_tx_hash", { length: 66 }),
  sourceReference: varchar("source_reference", { length: 255 }), // e.g., purchase_id
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
}, (t) => ({
  // sourceTxHashIdx: uniqueIndex("ambassador_commissions_txhash_idx").on(t.sourceTxHash),
  // ambassadorIdx: index("ambassador_commissions_amb_idx").on(t.ambassadorId),
  // statusIdx: index("ambassador_commissions_status_idx").on(t.status),
}));

export const partnerReputationEvents = pgTable("partner_reputation_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  ambassadorId: uuid("ambassador_id").references(() => ambassadors.id).notNull(),
  event: varchar("event", { length: 255 }).notNull(),
  points: integer("points").notNull(),
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  // ambassadorIdx: index("partner_reputation_events_amb_idx").on(t.ambassadorId),
}));

export const partnerCertifications = pgTable("partner_certifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  ambassadorId: uuid("ambassador_id").references(() => ambassadors.id).notNull(),
  courseName: varchar("course_name", { length: 255 }).notNull(),
  academyVersion: varchar("academy_version", { length: 50 }).notNull(), // e.g., "v1.0"
  score: integer("score"),
  status: varchar("status", { length: 50 }).default("TRAINING").notNull(), // TRAINING, EXAM_PENDING, ACCREDITED
  
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  // ambassadorIdx: index("partner_certifications_amb_idx").on(t.ambassadorId),
}));

export const ambassadorsRelations = relations(ambassadors, ({ one, many }) => ({
  manager: one(ambassadors, {
    fields: [ambassadors.managerId],
    references: [ambassadors.id],
    relationName: "ambassador_manager"
  }),
  managed: many(ambassadors, { relationName: "ambassador_manager" }),
  clients: many(ambassadorClients),
  commissions: many(ambassadorCommissions),
  reputationEvents: many(partnerReputationEvents),
  certifications: many(partnerCertifications),
}));

export const partnerReputationEventsRelations = relations(partnerReputationEvents, ({ one }) => ({
  ambassador: one(ambassadors, {
    fields: [partnerReputationEvents.ambassadorId],
    references: [ambassadors.id],
  }),
}));

export const partnerCertificationsRelations = relations(partnerCertifications, ({ one }) => ({
  ambassador: one(ambassadors, {
    fields: [partnerCertifications.ambassadorId],
    references: [ambassadors.id],
  }),
}));

export type Ambassador = typeof ambassadors.$inferSelect;
export type AmbassadorClient = typeof ambassadorClients.$inferSelect;
export type AmbassadorCommission = typeof ambassadorCommissions.$inferSelect;
export type PartnerReputationEvent = typeof partnerReputationEvents.$inferSelect;
export type PartnerCertification = typeof partnerCertifications.$inferSelect;

// =========================================================
// PANDORAS WHITELABEL MODULES (EVENTS & RESOURCE HUB)
// =========================================================

export const projectEventTypeEnum = pgEnum("project_event_type", [
  "MACRO",
  "CALENDAR",
  "1ON1"
]);

export const eventRegistrationStatusEnum = pgEnum("event_registration_status", [
  "CONFIRMED",
  "CANCELLED",
  "ATTENDED",
  "PENDING"
]);

export const projectEvents = pgTable("project_events", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id).notNull(),
  type: projectEventTypeEnum("type").default("MACRO").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  date: timestamp("date", { withTimezone: true }),
  location: varchar("location", { length: 255 }),
  config: jsonb("config").default({}), 
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const eventRegistrations = pgTable("event_registrations", {
  id: serial("id").primaryKey(),
  eventId: integer("event_id").references(() => platformAssets.id).notNull(),
  projectId: integer("project_id").references(() => projects.id).notNull(), // Cross-reference for easy marketing queries
  nombre: varchar("nombre", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  telefono: varchar("telefono", { length: 50 }).notNull(),
  perfil: varchar("perfil", { length: 100 }),
  montoInteres: varchar("monto_interes", { length: 100 }),
  telegram: varchar("telegram", { length: 255 }),
  status: eventRegistrationStatusEnum("status").default("CONFIRMED").notNull(),
  walletAddress: varchar("wallet_address", { length: 255 }),
  attestUid: varchar("attest_uid", { length: 255 }),
  selectedDateTime: timestamp("selected_date_time", { withTimezone: true }),
  registeredAt: timestamp("registered_at", { withTimezone: true }).defaultNow().notNull(),
});

export const projectEventsRelations = relations(projectEvents, ({ one, many }) => ({
  project: one(projects, {
    fields: [projectEvents.projectId],
    references: [projects.id],
  }),
  registrations: many(eventRegistrations),
}));

export const eventRegistrationsRelations = relations(eventRegistrations, ({ one }) => ({
  event: one(platformAssets, {
    fields: [eventRegistrations.eventId],
    references: [platformAssets.id],
  }),
  project: one(projects, {
    fields: [eventRegistrations.projectId],
    references: [projects.id],
  }),
}));

export type ProjectEvent = typeof projectEvents.$inferSelect;
export type EventRegistration = typeof eventRegistrations.$inferSelect;

// --- PANDORA KNOWLEDGE LAYER (BRIEFING ENGINE) ---
export const projectBriefings = pgTable("project_briefings", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id).notNull(),
  slug: varchar("slug", { length: 255 }).notNull(), // e.g., 'participate', 'realtors'
  title: varchar("title", { length: 255 }).notNull(),
  titleEn: varchar("title_en", { length: 255 }),
  subtitle: text("subtitle"),
  subtitleEn: text("subtitle_en"),
  
  // JSON array of blocks: { type: 'hero', data: {...} }
  blocks: jsonb("blocks").default([]).notNull(), 
  blocksEn: jsonb("blocks_en").default([]),
  
  status: varchar("status", { length: 50 }).default('published').notNull(),
  locale: varchar("locale", { length: 10 }).default('es').notNull(),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => ({
  projectSlugIdx: uniqueIndex("briefing_project_slug_idx").on(table.projectId, table.slug),
}));

export type ProjectBriefing = typeof projectBriefings.$inferSelect;

// --- TRANSPARENCY CENTER (PROJECT DOCUMENTS) ENUMS ---

export const documentTypeEnum = pgEnum("document_type", [
  "marketing",
  "disclosure",
  "legal",
  "technical",
  "financial",
  "operational",
  "educational",
  "certification"
]);

export const documentCategoryEnum = pgEnum("document_category", [
  "project_overview",
  "legal_asset_protection",
  "financial_model",
  "development_progress",
  "technology_security",
  "investor_education"
]);

export const documentFileTypeEnum = pgEnum("document_file_type", [
  "pdf",
  "external_link"
]);

export const documentStatusEnum = pgEnum("document_status", [
  "AVAILABLE",
  "REGULATORY_PROCESS",
  "IN_PROGRESS",
  "UNDER_REVIEW"
]);

export const documentVerificationStatusEnum = pgEnum("document_verification_status", [
  "NOT_VERIFIED",
  "INTERNAL_REVIEW",
  "VERIFIED",
  "EXTERNAL_VERIFIED"
]);

export const documentVisibilityEnum = pgEnum("document_visibility", [
  "PUBLIC",
  "PARTNER",
  "REGISTERED_USER",
  "INVESTOR",
  "ADMIN"
]);

export const projectDocuments = pgTable("project_documents", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").notNull().references(() => projects.id),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  documentType: documentTypeEnum("document_type").notNull(),
  category: documentCategoryEnum("category").notNull(),
  fileType: documentFileTypeEnum("file_type").default("external_link").notNull(),
  fileUrl: text("file_url").notNull(),
  storageProvider: varchar("storage_provider", { length: 50 }).default("external").notNull(),
  version: varchar("version", { length: 50 }).default("1.0").notNull(),
  status: documentStatusEnum("status").default("IN_PROGRESS").notNull(),
  verificationStatus: documentVerificationStatusEnum("verification_status").default("NOT_VERIFIED").notNull(),
  visibility: documentVisibilityEnum("visibility").default("ADMIN").notNull(),
  uploadedBy: varchar("uploaded_by", { length: 255 }), // Admin user ID
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => ({
  projectIndex: index("project_documents_project_idx").on(table.projectId),
  visibilityIndex: index("project_documents_visibility_idx").on(table.visibility)
}));

// --- PLATFORM ASSET REGISTRY ---
export const platformAssetTypeEnum = pgEnum("platform_asset_type", [
  "project_event",
  "document",
  "media",
  "calculator",
  "landing",
  "podcast",
  "keynote",
  "meeting",
  "link",
  "other"
]);

export const platformAssets = pgTable("platform_assets", {
  id: serial("id").primaryKey(),
  projectId: integer("project_id").references(() => projects.id).notNull(),
  type: platformAssetTypeEnum("type").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  
  // Exclusive Arcs for strict referential integrity
  eventId: integer("event_id"), // Mantenemos la columna pero ya no es FK hacia projectEvents. Será FK a platformAssets internamente? No, platformAssets.id ES el evento.
  // Wait, if platformAssets.id IS the event, then we don't need eventId in platformAssets. Let's comment it out.
  // eventId: integer("event_id").references(() => projectEvents.id),
  // future: documentId, mediaId, etc.
  
  // Metadatos Core
  version: varchar("version", { length: 50 }),
  description: text("description"), // Markdown
  tags: jsonb("tags"), // e.g. ["Founder", "Investor"]
  
  // Data Externa
  url: text("url"), // Link to Drive, YouTube, Zoom, etc.
  thumbnailUrl: text("thumbnail_url"),
  
  // Analítica Integrada
  views: integer("views").default(0).notNull(),
  clicks: integer("clicks").default(0).notNull(),
  conversions: integer("conversions").default(0).notNull(),
  linkedCampaignCount: integer("linked_campaign_count").default(0).notNull(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),

  // Metadatos Extendidos Strictos
  metadata: jsonb("metadata").default({}),

  status: varchar("status", { length: 50 }).default("active").notNull(),
  visibility: varchar("visibility", { length: 50 }).default("public").notNull(),
  createdBy: varchar("created_by", { length: 255 }).references(() => users.walletAddress),
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const platformAssetsRelations = relations(platformAssets, ({ one, many }) => ({
  project: one(projects, {
    fields: [platformAssets.projectId],
    references: [projects.id],
  }),
//   event: one(projectEvents, {
//     fields: [platformAssets.eventId],
//     references: [projectEvents.id],
//   }),
  campaigns: many(campaignAssets),
}));

// --- CAMPAIGN ASSETS (BRIDGE) ---
export const campaignAssets = pgTable("campaign_assets", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id").references(() => campaigns.id).notNull(),
  assetId: integer("asset_id").references(() => platformAssets.id).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const campaignAssetsRelations = relations(campaignAssets, ({ one }) => ({
  campaign: one(campaigns, {
    fields: [campaignAssets.campaignId],
    references: [campaigns.id],
  }),
  asset: one(platformAssets, {
    fields: [campaignAssets.assetId],
    references: [platformAssets.id],
  }),
}));

// --- CAMPAIGN TRACKERS (BRIDGE) ---
export const campaignTrackers = pgTable("campaign_trackers", {
  id: serial("id").primaryKey(),
  campaignId: integer("campaign_id").references(() => campaigns.id).notNull(),
  shortlinkId: integer("shortlink_id").references(() => shortlinks.id).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const campaignTrackersRelations = relations(campaignTrackers, ({ one }) => ({
  campaign: one(campaigns, {
    fields: [campaignTrackers.campaignId],
    references: [campaigns.id],
  }),
  shortlink: one(shortlinks, {
    fields: [campaignTrackers.shortlinkId],
    references: [shortlinks.id],
  }),
}));

// ════════════════════════════════════════════════════════════════════════════════
// PLATFORM OS v3 — INSTALLED PRODUCTS
// ════════════════════════════════════════════════════════════════════════════════
// One project (= Organization) can have N installed products.
// Hermes, Media Co, Tokenization, etc. are all installed_products rows.
//
// 🔒 PROTECTION: Never insert projectId = 2 (S'Narai) from Provisioning Engine.
//    Guarded in provisioning-engine.ts via PROTECTED_PROJECT_IDS = [2].
// ════════════════════════════════════════════════════════════════════════════════

export const installedProducts = pgTable("installed_products", {
  id: uuid("id").defaultRandom().primaryKey(),

  // FK to projects (= Organizations). NEVER project ID 2 (S'Narai) from auto-provisioning.
  projectId: integer("project_id").references(() => projects.id).notNull(),

  // Which product is installed
  product: varchar("product", { length: 50 }).notNull(),              // HERMES | MEDIA_CO | TOKENIZATION | SPV
  productFamily: varchar("product_family", { length: 50 }).notNull(), // GROWTH_OS | INFRASTRUCTURE | CAPITAL

  // Commercial plan and status
  plan: varchar("plan", { length: 50 }).default("sandbox").notNull(),   // sandbox | starter | growth | enterprise
  status: varchar("status", { length: 50 }).default("trial").notNull(), // trial | active | suspended | churned

  // ── Hermes Binding Layer (V5.1 Architecture) ──────────────────────────────
  // hermesInstanceId: persistent ID of the Hermes OS instance.
  //   - 'provisioned' mode: auto-generated as 'hermes_inst_{projectId}' on provision
  //   - 'existing' mode: set manually (e.g. 'snarai_prod_hermes' for S'Narai)
  // bindingMode: how this product was connected to Hermes.
  //   - 'provisioned': created by ProvisioningEngine (new clients)
  //   - 'existing': manually attached (S'Narai golden reference tenant, legacy)
  // 🔒 S'Narai (projectId=2) is ALWAYS 'existing'. Never 'provisioned'.
  hermesInstanceId: varchar("hermes_instance_id", { length: 100 }),
  bindingMode: varchar("binding_mode", { length: 20 }).default("provisioned").notNull(), // 'provisioned' | 'existing'

  // Capabilities installed for this product+plan combination
  // e.g. { voice: false, analytics: true, multiagent: false }
  capabilities: jsonb("capabilities").default({}).notNull(),

  // Connectors installed and their config
  // e.g. { telegram: { botToken: '...', webhookUrl: '...' }, signalwire: {...} }
  connectors: jsonb("connectors").default({}).notNull(),

  // Product configuration (prompt, branding, knowledge_pack)
  config: jsonb("config").default({}).notNull(),

  // Snapshot of runtime state — regenerated on config changes
  runtimeManifest: jsonb("runtime_manifest").default({}).notNull(),

  // Sprint 1.5: Pack Installer System properties
  packId: varchar("pack_id", { length: 100 }), // e.g., 'referral_trust_concierge'
  version: varchar("version", { length: 50 }).default('1.0.0'),
  migrationsVersion: integer("migrations_version").default(0),

  // Portal access — JWT token for magic-link client portal (single-use, 7 days)
  portalToken: text("portal_token").unique(),
  portalTokenUsed: boolean("portal_token_used").default(false).notNull(),
  portalSessionToken: text("portal_session_token"), // Active session after magic link consumed

  // Activation tracking
  activatedAt: timestamp("activated_at", { withTimezone: true }),
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),

  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  // One product type per project (each product installed once per org)
  projectProductUniqueIdx: uniqueIndex("installed_products_project_product_idx").on(t.projectId, t.product),
  statusIdx: index("installed_products_status_idx").on(t.status),
  portalTokenIdx: index("installed_products_portal_token_idx").on(t.portalToken),
}));

export const installedProductsRelations = relations(installedProducts, ({ one }) => ({
  project: one(projects, {
    fields: [installedProducts.projectId],
    references: [projects.id],
  }),
}));

// ============================================================================
// 🏛️ HERMES OS RUNTIME FOUNDATION (SPRINT 1.2)
// Core entities: Campaigns, Golden Links, Sessions, Events
// ============================================================================

export const goldenLinks = pgTable("golden_links", {
  id: uuid("id").defaultRandom().primaryKey(),
  campaignId: integer("campaign_id").references(() => campaigns.id).notNull(),
  slug: varchar("slug", { length: 150 }).notNull().unique(), // e.g., 'primos-2026/sofia'
  channel: varchar("channel", { length: 50 }), // 'web', 'telegram', 'whatsapp'
  referrerId: varchar("referrer_id", { length: 100 }),
  relationshipOverride: varchar("relationship_override", { length: 50 }), // 'family', 'investor'
  isActive: boolean("is_active").default(true).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  metadata: jsonb("metadata").default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const conversationSessions = pgTable("conversation_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: integer("tenant_id").references(() => projects.id).notNull(),
  leadId: uuid("lead_id").references(() => marketingLeads.id), // Can be anonymous initially
  channel: varchar("channel", { length: 50 }).notNull(), // 'web_widget', 'telegram'
  contactContext: jsonb("contact_context").default({}), // Flushed from Redis when session ends
  journeyId: varchar("journey_id", { length: 100 }), // The journey being executed
  currentStage: varchar("current_stage", { length: 100 }),
  isActive: boolean("is_active").default(true).notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  metadata: jsonb("metadata").default({}),
});

export const hermesEvents = pgTable("hermes_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: integer("tenant_id").references(() => projects.id).notNull(),
  sessionId: uuid("session_id").references(() => conversationSessions.id),
  leadId: uuid("lead_id").references(() => marketingLeads.id),
  eventType: varchar("event_type", { length: 100 }).notNull(), // Strictly: domain.entity.action (e.g. 'campaign.link.clicked')
  payload: jsonb("payload").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// --- ARTIFACT STORE ---
export const compiledArtifacts = pgTable("compiled_artifacts", {
  id: serial("id").primaryKey(),
  tenantId: integer("tenant_id").references(() => projects.id).notNull(),
  type: varchar("type", { length: 50 }).notNull(), // 'runtime' | 'content' | 'discovery' | 'media' | 'reasoning'
  checksum: varchar("checksum", { length: 100 }).notNull(),
  version: varchar("version", { length: 50 }).notNull(),
  uri: varchar("uri", { length: 500 }).notNull(), // S3, R2, or local path
  sizeBytes: integer("size_bytes").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ----------------------------------------------------------------------------
// HERMES OS TABLES (SPRINT 9)
// ----------------------------------------------------------------------------

export const hermesJobs = pgTable("hermes_jobs", {
  id: varchar("id", { length: 255 }).primaryKey(), // executionId
  tenantId: varchar("tenant_id", { length: 255 }).notNull(),
  state: varchar("state", { length: 50 }).notNull(), // JobState
  request: jsonb("request").notNull(), // ExecutionRequest
  result: jsonb("result"), // ExecutionResult
  callbackSecret: varchar("callback_secret", { length: 255 }),
  providerId: varchar("provider_id", { length: 255 }),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const hermesJournal = pgTable("hermes_journal", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestId: varchar("request_id", { length: 255 }).notNull(),
  tenantId: varchar("tenant_id", { length: 255 }).notNull(),
  capability: varchar("capability", { length: 255 }).notNull(),
  executionStatus: varchar("execution_status", { length: 50 }).notNull(),
  artifactsGenerated: integer("artifacts_generated").default(0),
  resolvedBinding: jsonb("resolved_binding"),
  resolvedProvider: jsonb("resolved_provider"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================================================
// 🏛️ OPERATIONAL STATE LAYER (SPRINT 19)
// ============================================================================

export const installedPacks = pgTable("installed_packs", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: varchar("organization_id", { length: 255 }).notNull(),
  packId: varchar("pack_id", { length: 255 }).notNull(),
  version: varchar("version", { length: 50 }).notNull(),
  status: varchar("status", { length: 50 }).default('active').notNull(),
  configuration: jsonb("configuration").default({}).notNull(),
  installedAt: timestamp("installed_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const missions = pgTable("missions", {
  id: varchar("id", { length: 255 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 255 }).notNull(),
  packId: varchar("pack_id", { length: 255 }).notNull(),
  packVersion: varchar("pack_version", { length: 50 }).notNull(),
  goalId: varchar("goal_id", { length: 255 }).notNull(),
  status: varchar("status", { length: 50 }).default('active').notNull(),
  currentPhase: varchar("current_phase", { length: 100 }).notNull(),
  state: jsonb("state").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const missionMilestones = pgTable("mission_milestones", {
  id: uuid("id").defaultRandom().primaryKey(),
  missionId: varchar("mission_id", { length: 255 }).references(() => missions.id).notNull(),
  key: varchar("key", { length: 255 }).notNull(),
  status: boolean("status").default(false).notNull(), // completed
  metadata: jsonb("metadata").default({}),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const missionEvents = pgTable("mission_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  missionId: varchar("mission_id", { length: 255 }).references(() => missions.id).notNull(),
  eventType: varchar("event_type", { length: 100 }).notNull(),
  payload: jsonb("payload").default({}).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const missionSnapshots = pgTable("mission_snapshots", {
  id: uuid("id").defaultRandom().primaryKey(),
  missionId: varchar("mission_id", { length: 255 }).references(() => missions.id).notNull(),
  state: jsonb("state").default({}).notNull(),
  phase: varchar("phase", { length: 100 }).notNull(),
  milestones: jsonb("milestones").default([]).notNull(),
  activeGoal: varchar("active_goal", { length: 255 }),
  nextAction: varchar("next_action", { length: 255 }),
  reason: jsonb("reason").default([]), // ["branding completed", "campaign phase reached"]
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// 🏛️ STRATEGY PERSISTENCE LAYER (SPRINT 21)
// ============================================================================

export const strategyDecisions = pgTable("strategy_decisions", {
  id: varchar("id", { length: 255 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 255 }).notNull(),
  missionId: varchar("mission_id", { length: 255 }).notNull(),
  packId: varchar("pack_id", { length: 255 }).notNull(),
  packVersion: varchar("pack_version", { length: 50 }).notNull(),
  decisionType: varchar("decision_type", { length: 50 }).notNull(), // 'propose_action', etc.
  objective: text("objective").notNull(),
  reason: jsonb("reason").notNull(), // StrategyDecisionReason
  confidence: doublePrecision("confidence"),
  workflow: varchar("workflow", { length: 255 }),
  metadata: jsonb("metadata").default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// 🏛️ GOVERNANCE LAYER (SPRINT 20.5)
// ============================================================================

export const operationalIntents = pgTable("operational_intents", {
  id: varchar("id", { length: 255 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 255 }).notNull(),
  missionId: varchar("mission_id", { length: 255 }).notNull(),
  packId: varchar("pack_id", { length: 255 }).notNull(),
  packVersion: varchar("pack_version", { length: 50 }).notNull(),
  strategyDecisionId: varchar("strategy_decision_id", { length: 255 }).notNull(),
  intentType: varchar("intent_type", { length: 100 }).notNull(),
  objective: text("objective").notNull(),
  rationale: text("rationale").notNull(),
  constraints: jsonb("constraints").default([]).notNull(),
  approvalPolicy: jsonb("approval_policy").default({}).notNull(),
  status: varchar("status", { length: 50 }).default('proposed').notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  orgStatusIdx: index("operational_intents_org_status_idx").on(table.organizationId, table.status)
}));

export const operationalApprovals = pgTable("operational_approvals", {
  id: uuid("id").defaultRandom().primaryKey(),
  intentId: varchar("intent_id", { length: 255 }).references(() => operationalIntents.id).notNull(),
  actorId: varchar("actor_id", { length: 255 }).notNull(),
  decision: varchar("decision", { length: 50 }).notNull(), // 'approved' | 'rejected'
  reason: text("reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const operationalIntentGovernanceEvents = pgTable("operational_intent_governance_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  intentId: varchar("intent_id", { length: 255 }).notNull(),
  organizationId: varchar("organization_id", { length: 255 }).notNull(),
  actorId: varchar("actor_id", { length: 255 }),
  actorType: varchar("actor_type", { length: 50 }).notNull(),
  eventType: varchar("event_type", { length: 100 }).notNull(),
  aggregateType: varchar("aggregate_type", { length: 100 }).notNull().default("operational_intent"),
  aggregateId: varchar("aggregate_id", { length: 255 }).notNull(),
  payload: jsonb("payload").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  correlationId: varchar("correlation_id", { length: 255 }),
  causationId: varchar("causation_id", { length: 255 }),
}, (table) => ({
  orgIdx: index("op_intent_gov_events_org_idx").on(table.organizationId),
  intentIdx: index("op_intent_gov_events_intent_idx").on(table.intentId),
}));

export const outboxEvents = pgTable("outbox_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: varchar("organization_id", { length: 255 }),
  aggregateType: varchar("aggregate_type", { length: 100 }).notNull(),
  aggregateId: varchar("aggregate_id", { length: 255 }).notNull(),
  eventType: varchar("event_type", { length: 100 }).notNull(),
  payload: jsonb("payload").notNull(),
  status: varchar("status", { length: 20 }).default('pending').notNull(),
  attempts: integer("attempts").default(0).notNull(),
  lastError: text("last_error"),
  lockedAt: timestamp("locked_at", { withTimezone: true }),
  lockedBy: varchar("locked_by", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
});

// --- EXECUTION OS (ADR-018) ---

export const executionRecords = pgTable("execution_records", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: varchar("organization_id", { length: 255 }).notNull(),
  missionId: varchar("mission_id", { length: 255 }).notNull(),
  intentId: varchar("intent_id", { length: 255 }).notNull(),
  capabilityId: varchar("capability_id", { length: 255 }).notNull(),
  idempotencyKey: varchar("idempotency_key", { length: 255 }).notNull(),
  state: varchar("state", { length: 20 }).default('QUEUED').notNull(),
  result: jsonb("result"),
  error: jsonb("error"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  orgIdx: index("exec_records_org_idx").on(table.organizationId),
  intentIdx: index("exec_records_intent_idx").on(table.intentId),
  idempotencyIdx: uniqueIndex("exec_records_idempotency_idx").on(table.organizationId, table.capabilityId, table.idempotencyKey)
}));

// --- NEXUS DEAL ROOMS (Nivel 2 · Transaction Layer) ---

export const nexusDealKindEnum = pgEnum("nexus_deal_kind", [
  "PROPOSAL",   // Propuesta inicial de colaboración (no vinculante, documento de trabajo)
  "AGREEMENT",  // Acuerdo de colaboración
  "CONTRACT",   // Contrato formal
  "AMENDMENT",  // Enmienda a un acuerdo existente
  "CHARTER",    // Documento fundacional / governance (Founders Agreement, charter de LLC, pacto de socios)
]);

export const nexusDealStatusEnum = pgEnum("nexus_deal_status", [
  "DRAFT",
  /** Documento de lectura ya abierto a prospectos (pitch). No es un contrato. */
  "PUBLISHED",
  "PROPOSAL_SENT",
  "REVIEW",
  "ACCEPTED",
  "SIGNED",
  "EXECUTING",
  "EXECUTED",
]);

export const nexusSignerStatusEnum = pgEnum("nexus_signer_status", [
  "PENDING",     // Email registrado, sin magic link enviado
  "MAGIC_SENT",  // Magic link enviado
  "VIEWED",      // Abrió el documento con token válido
  "SIGNED",      // Firmó/aceptó
]);

/**
 * Deal Pod — mini-tenant de oportunidad.
 *
 * Agrupa una operación completa (landing, radar, deal room, cliente, cierre) sin
 * tocar el modelo de tenants: sigue viviendo en `canonical_org_id` (por defecto
 * `pandoras`) y se aísla por `pod_id`.
 */
export const nexusDealPods = pgTable('nexus_deal_pods', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: varchar('code', { length: 64 }).notNull().unique(),
  displayName: varchar('display_name', { length: 255 }).notNull(),
  status: varchar('status', { length: 24 }).notNull().default('ACTIVE'),
  confidentiality: varchar('confidentiality', { length: 24 }).notNull().default('OFF_MARKET'),
  feeEntity: varchar('fee_entity', { length: 255 }),
  feePct: decimal('fee_pct', { precision: 5, scale: 2 }),
  currency: varchar('currency', { length: 8 }).notNull().default('USD'),
  canonicalOrgId: varchar('canonical_org_id', { length: 256 }).notNull().default('pandoras'),
  createdBy: varchar('created_by', { length: 255 }),
  config: jsonb('config').$type<Record<string, unknown>>().notNull().default({}),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  return {
    statusIdx: index('idx_deal_pods_status').on(t.status),
  };
});

export const nexusOutreachLinks = pgTable('nexus_outreach_links', {
  id: uuid('id').defaultRandom().primaryKey(),
  /** Opcional: un link puede apuntar a un tenant (S'Narai) sin Deal Pod. */
  podId: uuid('pod_id').references(() => nexusDealPods.id, { onDelete: 'cascade' }),
  /** Destino propio cuando no hay pod (portal del tenant, campaña, etc.). */
  destinationUrl: varchar('destination_url', { length: 600 }),
  code: varchar('code', { length: 64 }).notNull().unique(),
  door: varchar('door', { length: 32 }),
  targetLabel: varchar('target_label', { length: 255 }),
  targetOrg: varchar('target_org', { length: 255 }),
  targetRole: varchar('target_role', { length: 255 }),
  disabledAt: timestamp('disabled_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  return {
    podIdx: index('idx_outreach_links_pod').on(t.podId),
  };
});

export const nexusOutreachEvents = pgTable('nexus_outreach_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  linkId: uuid('link_id').notNull().references(() => nexusOutreachLinks.id, { onDelete: 'cascade' }),
  event: varchar('event', { length: 24 }).notNull().default('OPEN'),
  ipHash: varchar('ip_hash', { length: 64 }),
  userAgent: text('user_agent'),
  referer: text('referer'),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  at: timestamp('at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  return {
    linkAtIdx: index('idx_outreach_events_link').on(t.linkId, t.at),
  };
});

export const nexusDealRooms = pgTable("nexus_deal_rooms", {
  id: uuid("id").defaultRandom().primaryKey(),
  publicId: varchar("public_id", { length: 64 }).notNull().unique(),
  title: varchar("title", { length: 255 }).notNull().default("Acuerdo de Colaboración"),
  kind: nexusDealKindEnum("kind").notNull().default("PROPOSAL"),
  counterparty: text("counterparty").notNull(),
  relation: text("relation").notNull().default("Strategic Partner"),
  company: text("company").notNull().default("MXHUB ECOSISTEMA BLOCKCHAIN S.A. DE C.V."),
  status: nexusDealStatusEnum("status").notNull().default("DRAFT"),
  summary: text("summary"),
  cognitiveSummary: jsonb("cognitive_summary").$type<Array<string>>().default([]),
  presentationId: varchar("presentation_id", { length: 64 }), // Deck del catálogo soberano (opcional)
  autoShare: boolean("auto_share").notNull().default(true),
  openSign: boolean("open_sign").notNull().default(false),
  taskRef: text("task_ref"),
  nextRoomId: uuid("next_room_id"),
  enteredIntoForceAt: timestamp("entered_into_force_at", { withTimezone: true }),
  // NDA Engine (v1.0)
  ndaEnabled: boolean("nda_enabled").notNull().default(false),
  /**
   * `false` = documento de lectura (memorándum, deck, propuesta informativa): se
   * abre con NDA pero no se firma. Evita que un inversionista "acepte" un pitch y
   * que la sala pase a SIGNED por ello.
   */
  signatureRequired: boolean("signature_required").notNull().default(true),
  ndaPhase: varchar("nda_phase", { length: 32 }).notNull().default("after_proposal"), // 'before_proposal' | 'after_proposal'
  ndaVersion: varchar("nda_version", { length: 32 }).notNull().default("v1.0"),
  /**
   * Prueba de fondos (POF) para este deal. Se decide al crear la sala:
   * sólo los tratos que la requieren (p. ej. compra de activo) la activan.
   * Si está en false, la sala no pide POF y el OM se libera con NDA firmado.
   */
  pofEnabled: boolean("pof_enabled").notNull().default(false),
  /** Ocultar del listado sin borrar (demo, pruebas, deals cerrados). */
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  // Multi-collaborator isolation & sharing
  createdBy: text("created_by"),
  /** Deal Pod al que pertenece esta sala (opcional). */
  podId: uuid("pod_id").references(() => nexusDealPods.id, { onDelete: "set null" }),
  /** Cliente del CRM al que pertenece este Deal Room (opcional). */
  clientId: text("client_id").references(() => clients.id, { onDelete: "set null" }),
  sharedWith: jsonb("shared_with").$type<Array<{ email: string; name?: string; sharedAt: string; sharedBy: string }>>().default([]).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Decks como DATO (CMS soberano): el contenido vive en jsonb, no en JSX.
 * `slides` es un arreglo de bloques tipados que renderiza `pitch/deck/[slug]`.
 */
export const nexusPresentations = pgTable("nexus_presentations", {
  slug: varchar("slug", { length: 64 }).primaryKey(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  category: varchar("category", { length: 128 }),
  status: varchar("status", { length: 32 }).notNull().default("DRAFT"),
  targetMinutes: integer("target_minutes").notNull().default(30),
  proposalKey: varchar("proposal_key", { length: 64 }),
  guardrails: jsonb("guardrails").$type<string[]>().notNull().default([]),
  slides: jsonb("slides").$type<unknown[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const nexusDealSections = pgTable("nexus_deal_sections", {
  id: uuid("id").defaultRandom().primaryKey(),
  roomId: uuid("room_id").notNull().references(() => nexusDealRooms.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 4 }).notNull(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull().default(""),
  content: text("content").notNull().default(""),
});

export const nexusDealAuditEvents = pgTable("nexus_deal_audit_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  roomId: uuid("room_id").notNull().references(() => nexusDealRooms.id, { onDelete: "cascade" }),
  at: timestamp("at", { withTimezone: true }).defaultNow().notNull(),
  actor: text("actor").notNull().default("Nexus Ops"),
  action: text("action").notNull(),
  detail: text("detail"),
});

export const nexusDealSigners = pgTable("nexus_deal_signers", {
  id: uuid("id").defaultRandom().primaryKey(),
  roomId: uuid("room_id").notNull().references(() => nexusDealRooms.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  status: nexusSignerStatusEnum("status").notNull().default("PENDING"),
  tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }),
  signedAt: timestamp("signed_at", { withTimezone: true }),
  signatureName: text("signature_name"),
  wallet: text("wallet"),
  signature: text("signature"),
  signatureMessage: text("signature_message"),
  signatureCompany: text("signature_company"),
  signatureRole: text("signature_role"),
  /** Teléfono de contacto del firmante (opcional, capturado al firmar). */
  signaturePhone: varchar("signature_phone", { length: 40 }),
  /** Constancia de que el documento (PDF) se envió al firmante. */
  documentSentAt: timestamp("document_sent_at", { withTimezone: true }),
  /** POF: none | declared | verified. El OM solo se entrega con `verified`. */
  pofStatus: varchar("pof_status", { length: 24 }).default("none"),
  pofVerifiedAt: timestamp("pof_verified_at", { withTimezone: true }),
  omSentAt: timestamp("om_sent_at", { withTimezone: true }),
}, (table) => ({
  roomEmailIdx: uniqueIndex("nexus_signers_room_email_idx").on(table.roomId, table.email),
}));

/**
 * POF del firmante: declaración + carta del fondo.
 * Se guarda en Postgres (límite de 5 MB en la ruta) para no depender de S3.
 */
export const nexusDealPofDocuments = pgTable('nexus_deal_pof_documents', {
  id: uuid('id').defaultRandom().primaryKey(),
  roomId: uuid('room_id').notNull().references(() => nexusDealRooms.id, { onDelete: 'cascade' }),
  signerEmail: text('signer_email').notNull(),
  filename: text('filename').notNull(),
  mimeType: varchar('mime_type', { length: 64 }).notNull(),
  sizeBytes: integer('size_bytes').notNull(),
  content: bytea('content').notNull(),
  entityName: text('entity_name'),
  fundName: text('fund_name'),
  amountRange: varchar('amount_range', { length: 64 }),
  notes: text('notes'),
  uploadedAt: timestamp('uploaded_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  return {
    roomEmailIdx: index('idx_pof_room_email').on(t.roomId, t.signerEmail),
  };
});

export const nexusDealComments = pgTable("nexus_deal_comments", {
  id: uuid("id").defaultRandom().primaryKey(),
  roomId: uuid("room_id").notNull().references(() => nexusDealRooms.id, { onDelete: "cascade" }),
  sectionCode: varchar("section_code", { length: 4 }).notNull(),
  author: text("author").notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const nexusDealAttachments = pgTable("nexus_deal_attachments", {
  id: uuid("id").defaultRandom().primaryKey(),
  roomId: uuid("room_id").notNull().references(() => nexusDealRooms.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  url: text("url").notNull(),
  uploadedBy: text("uploaded_by").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const nexusDealRoomsRelations = relations(nexusDealRooms, ({ many }) => ({
  sections: many(nexusDealSections),
  audit: many(nexusDealAuditEvents),
  signers: many(nexusDealSigners),
  comments: many(nexusDealComments),
  attachments: many(nexusDealAttachments),
}));

export const nexusDealSectionsRelations = relations(nexusDealSections, ({ one }) => ({
  room: one(nexusDealRooms, { fields: [nexusDealSections.roomId], references: [nexusDealRooms.id] }),
}));

export const nexusDealAuditEventsRelations = relations(nexusDealAuditEvents, ({ one }) => ({
  room: one(nexusDealRooms, { fields: [nexusDealAuditEvents.roomId], references: [nexusDealRooms.id] }),
}));

export const nexusDealSignersRelations = relations(nexusDealSigners, ({ one }) => ({
  room: one(nexusDealRooms, { fields: [nexusDealSigners.roomId], references: [nexusDealRooms.id] }),
}));

export const nexusDealCommentsRelations = relations(nexusDealComments, ({ one }) => ({
  room: one(nexusDealRooms, { fields: [nexusDealComments.roomId], references: [nexusDealRooms.id] }),
}));

export const nexusDealAttachmentsRelations = relations(nexusDealAttachments, ({ one }) => ({
  room: one(nexusDealRooms, { fields: [nexusDealAttachments.roomId], references: [nexusDealRooms.id] }),
}));

// ── NDA ACCEPTANCES (Global bypass registry) ──────────────────────────────────
// One record per (email, nda_version). If present, user gets auto-bypass on
// any future deal that requires the same NDA version.
export const nexusNdaAcceptances = pgTable("nexus_nda_acceptances", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull(),
  ndaVersion: varchar("nda_version", { length: 32 }).notNull().default("v1.0"),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }).defaultNow().notNull(),
  wallet: text("wallet"),
  signature: text("signature"),
  signatureMessage: text("signature_message"),
  signatureCompany: text("signature_company"),
  signatureRole: text("signature_role"),
  // Room where NDA was first accepted (traceability)
  firstRoomId: uuid("first_room_id").references(() => nexusDealRooms.id, { onDelete: "set null" }),
  ip: text("ip"),
  userAgent: text("user_agent"),
}, (table) => ({
  emailVersionIdx: uniqueIndex("nexus_nda_email_version_idx").on(table.email, table.ndaVersion),
}));

export const nexusNdaAcceptancesRelations = relations(nexusNdaAcceptances, ({ one }) => ({
  firstRoom: one(nexusDealRooms, { fields: [nexusNdaAcceptances.firstRoomId], references: [nexusDealRooms.id] }),
}));

// --- EVENT SPINE (Integration Contract v1.2) ---

export const platformEvents = pgTable("platform_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  eventId: text("event_id").notNull().unique(), 
  eventType: text("event_type").notNull(),      
  
  identityId: text("identity_id"),              
  correlationId: text("correlation_id").notNull(),
  causationId: text("causation_id"),
  
  sourceSystem: text("source_system").notNull(),
  sourceChannel: text("source_channel"),
  organizationId: text("organization_id"),
  projectId: text("project_id"),
  
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  
  identityContext: jsonb("identity_context"),
  attribution: jsonb("attribution"),
  payload: jsonb("payload").notNull().default({}),

  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const channelIdentityBindings = pgTable("channel_identity_bindings", {
  id: uuid("id").defaultRandom().primaryKey(),
  identityId: varchar("identity_id", { length: 256 }).notNull(), 
  channel: varchar("channel", { length: 50 }).notNull(), // 'whatsapp', 'telegram', 'email'
  externalUserId: varchar("external_user_id", { length: 255 }).notNull(), // wa_id, chatId, email
  address: varchar("address", { length: 255 }).notNull(), // phone number, handle, email
  status: varchar("status", { length: 50 }).default('ACTIVE').notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
//  unqIdx: uniqueIndex("channel_external_user_unique").on(t.channel, t.externalUserId),
//  identityIdx: index("cib_identity_idx").on(t.identityId),
}));

export const channelOutbox = pgTable("channel_outbox", {
  id: uuid("id").defaultRandom().primaryKey(),
  idempotencyKey: varchar("idempotency_key", { length: 255 }).notNull(),
  status: varchar("status", { length: 50 }).default('PENDING').notNull(),
  type: varchar("type", { length: 255 }).notNull(),
  channel: varchar("channel", { length: 50 }).notNull(),
  payload: jsonb("payload").notNull(),
  correlationId: varchar("correlation_id", { length: 255 }).notNull(),
  targetAddress: varchar("target_address", { length: 255 }),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
// }, (t) => ({
//   idemIdx: uniqueIndex("channel_outbox_idempotency_unique").on(t.idempotencyKey),
//   statusIdx: index("channel_outbox_status_idx").on(t.status),
// }));
}
);
// --- PHASE 6.8: HERMES KNOWLEDGE GOVERNANCE ---

export const hermesKnowledge = pgTable("hermes_knowledge", {
  id: varchar("id", { length: 255 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 255 }).notNull(),
  dimension: varchar("dimension", { length: 50 }).notNull(), // e.g. 'identity', 'business'
  key: varchar("key", { length: 255 }).notNull(),            // logical unit of knowledge
  content: text("content"),                                  // Nullable post-K25 Phase C plaintext purge (stored in IPFS Sovereign Vault)
  status: varchar("status", { length: 50 }).notNull(),       // 'DISCOVERED', 'PENDING_REVIEW', 'ACTIVE', 'REJECTED', 'SUPERSEDED'
  visibility: varchar("visibility", { length: 50 }).notNull(),
  classification: varchar("classification", { length: 50 }).notNull().default('PUBLIC'), // PUBLIC, TENANT_RESTRICTED, B2B_RESTRICTED, INTERNAL_OPERATIONAL, CONFIDENTIAL, SECRET
  authority: varchar("authority", { length: 50 }).notNull(),
  version: integer("version").notNull(),
  source: varchar("source", { length: 50 }).notNull(),
  sourceReference: text("source_reference"),
  createdBy: varchar("created_by", { length: 255 }).notNull(),
  supersedesId: varchar("supersedes_id", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  tenantDimensionStatusIdx: index("hermes_knowledge_tds_idx").on(t.organizationId, t.dimension, t.status),
  // Prevent two ACTIVE versions for the same logical knowledge unit (key)
  uniqueActiveKnowledge: uniqueIndex("hermes_knowledge_unique_active").on(t.organizationId, t.dimension, t.key).where(sql`${t.status} = 'ACTIVE'`),
}));

export const hermesGovernanceAudit = pgTable("hermes_governance_audit", {
  id: varchar("id", { length: 255 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 255 }).notNull(),
  knowledgeId: varchar("knowledge_id", { length: 255 }).notNull(),
  version: integer("version").notNull(),
  eventType: varchar("event_type", { length: 50 }).notNull(), // CREATE, APPROVE, REJECT, SUPERSEDE
  actorId: varchar("actor_id", { length: 255 }).notNull(),
  actorType: varchar("actor_type", { length: 50 }).notNull(), // USER, SYSTEM
  oldStatus: varchar("old_status", { length: 50 }),
  newStatus: varchar("new_status", { length: 50 }).notNull(),
  reason: text("reason"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  tenantAuditIdx: index("hermes_audit_tenant_idx").on(t.organizationId),
  knowledgeAuditIdx: index("hermes_audit_knowledge_idx").on(t.knowledgeId),
}));

// --- PHASE 6.8B: HERMES SECURITY AUDIT EVENT SPINE (APPEND-ONLY HASH CHAIN) ---

export const hermesSecurityEvents = pgTable("hermes_security_events", {
  id: varchar("id", { length: 255 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 255 }).notNull(),
  actorId: varchar("actor_id", { length: 255 }),
  eventType: varchar("event_type", { length: 100 }).notNull(), // DECRYPTION, SSRF_BLOCKED, CROSS_TENANT_BLOCKED, TOOL_UNAUTHORIZED, DISCLOSURE_BLOCKED
  severity: varchar("severity", { length: 50 }).notNull(),     // INFO, WARN, CRITICAL
  policyDecision: varchar("policy_decision", { length: 50 }).notNull(), // ALLOW, DENY, ESCALATE
  correlationId: varchar("correlation_id", { length: 255 }).notNull(),
  artifactId: varchar("artifact_id", { length: 255 }),
  toolId: varchar("tool_id", { length: 255 }),
  classification: varchar("classification", { length: 50 }),
  contentHash: varchar("content_hash", { length: 128 }),
  eventHash: varchar("event_hash", { length: 128 }).notNull(),
  previousEventHash: varchar("previous_event_hash", { length: 128 }).notNull(),
  sequenceNumber: integer("sequence_number").notNull(),
  metadata: jsonb("metadata"), // Zero-plaintext: forensic metadata only
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  tenantIdx: index("hermes_sec_tenant_idx").on(t.organizationId),
  correlationIdx: index("hermes_sec_correlation_idx").on(t.correlationId),
  eventHashIdx: uniqueIndex("hermes_sec_event_hash_unique").on(t.eventHash),
  seqIdx: uniqueIndex("hermes_sec_tenant_seq_unique").on(t.organizationId, t.sequenceNumber),
}));

// --- PHASE 6.9: ADD-ON REGISTRY & INSTALLATION GOVERNANCE ---

export const hermesAddons = pgTable("hermes_addons", {
  id: varchar("id", { length: 256 }).primaryKey(),
  name: varchar("name", { length: 256 }).notNull(),
  version: varchar("version", { length: 50 }).notNull(),
  type: varchar("type", { length: 50 }).notNull(), // 'CAPABILITY', 'COMPOSITE', etc.
  description: text("description").notNull(),
  manifest: jsonb("manifest").notNull(), // Full HermesAddOnManifest
  status: varchar("status", { length: 50 }).default('AVAILABLE').notNull(), // 'AVAILABLE' | 'DEPRECATED'
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
});

export const hermesAddonInstallations = pgTable("hermes_addon_installations", {
  id: varchar("id", { length: 256 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 256 }).notNull().references(() => projects.slug, { onDelete: 'cascade' }),
  addonId: varchar("addon_id", { length: 256 }).notNull().references(() => hermesAddons.id),
  version: varchar("version", { length: 50 }).notNull(),
  
  // 'AVAILABLE' | 'INSTALLING' | 'CONFIGURING' | 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATING' | 'DEACTIVATED' | 'FAILED' | 'REJECTED'
  status: varchar("status", { length: 50 }).notNull(),
  
  configuration: jsonb("configuration").default({}).notNull(),
  manifestSnapshot: jsonb("manifest_snapshot"), // Pinned manifest at approval time

  
  installedBy: varchar("installed_by", { length: 256 }).notNull(),
  approvedBy: varchar("approved_by", { length: 256 }),
  
  installedAt: timestamp("installed_at").defaultNow().notNull(),
  activatedAt: timestamp("activated_at"),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, (t) => ({
  tenantInstallationIdx: index("hermes_addon_install_tenant_idx").on(t.organizationId),
  tenantAddonUnique: uniqueIndex("hermes_addon_install_unique").on(t.organizationId, t.addonId).where(sql`${t.status} != 'DEACTIVATED'`),
}));

export const hermesAddonAudit = pgTable("hermes_addon_audit", {
  id: varchar("id", { length: 256 }).primaryKey(), // evt_1234
  organizationId: varchar("organization_id", { length: 256 }).notNull().references(() => projects.slug, { onDelete: 'cascade' }),
  addonId: varchar("addon_id", { length: 256 }).notNull(),
  installationId: varchar("installation_id", { length: 256 }).notNull(),
  
  // 'INSTALL_REQUESTED', 'CONFIGURATION_UPDATED', 'SUBMITTED_FOR_APPROVAL', 'APPROVED', 'REJECTED', 'ACTIVATED', 'SUSPENDED', 'DEACTIVATED', 'VERSION_UPDATED'
  eventType: varchar("event_type", { length: 50 }).notNull(),
  
  actorId: varchar("actor_id", { length: 256 }).notNull(),
  actorType: varchar("actor_type", { length: 50 }).notNull(), // 'USER' | 'SYSTEM'
  
  oldStatus: varchar("old_status", { length: 50 }),
  newStatus: varchar("new_status", { length: 50 }).notNull(),
  
  version: varchar("version", { length: 50 }).notNull(),
  reason: text("reason"),
  metadata: jsonb("metadata"),
  
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => ({
  tenantAddonAuditIdx: index("hermes_addon_audit_tenant_idx").on(t.organizationId),
  installationAuditIdx: index("hermes_addon_audit_installation_idx").on(t.installationId),
}));

/**
 * 🔐 Contact Doctrine Seals — Registro de sellos K25 de las directivas de contacto.
 * Cada versi n de una doctrina de contacto (directivas de bienvenida, pol ticas y
 * contexto de negocio) se sella a IPFS (Kubo soberano) con envelope cifrado; esta
 * tabla guarda el puntero de integridad (CID derivable === pinneado) y la firma.
 */
export const contactDoctrineSeals = pgTable("contact_doctrine_seals", {
  id: uuid("id").defaultRandom().primaryKey(),
  leadId: uuid("lead_id").references(() => marketingLeads.id, { onDelete: 'cascade' }).notNull(),
  version: integer("version").notNull().default(1),
  cid: varchar("cid", { length: 128 }).notNull(),
  ipfsUri: varchar("ipfs_uri", { length: 160 }),
  contentHash: varchar("content_hash", { length: 64 }).notNull(),
  contactRef: varchar("contact_ref", { length: 64 }).notNull(),
  hmacSignature: varchar("hmac_signature", { length: 128 }),
  agentSignature: text("agent_signature"),
  pinned: boolean("pinned").default(false).notNull(),
  integrity: boolean("integrity").default(false).notNull(),
  pendingReplica: boolean("pending_replica").default(true).notNull(),
  provider: varchar("provider", { length: 32 }),
  sealedAt: timestamp("sealed_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  // drizzle-kit generation bypass
  return {
    // leadVersionUnique: uniqueIndex("contact_doctrine_seals_lead_version_uq").on(t.leadId, t.version),
    // leadIdx: index("contact_doctrine_seals_lead_idx").on(t.leadId),
  };
});

export const hermesConversations = pgTable("hermes_conversations", {
  id: varchar("id", { length: 256 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 256 }).notNull().references(() => projects.slug, { onDelete: 'cascade' }),
  identityId: uuid("identity_id").references(() => marketingIdentities.id, { onDelete: 'set null' }),
  conversationId: varchar("conversation_id", { length: 256 }).notNull(),
  channel: varchar("channel", { length: 50 }).notNull(), // 'WHATSAPP' | 'TELEGRAM' | 'WEB' | 'SMS'
  surface: varchar("surface", { length: 50 }), // 'NEXUS' | 'DEAL_ROOM' | 'BOT' | 'PORTAL_AMBIENT' | 'LANDING'
  status: varchar("status", { length: 50 }).notNull().default('ACTIVE'), // 'ACTIVE' | 'PAUSED_HUMAN' | 'RESOLVED'
  escalationReason: varchar("escalation_reason", { length: 100 }), // 'FRUSTRATION' | 'USER_REQUEST' | 'POLICY_VIOLATION' | 'KNOWLEDGE_GAP' | 'MANUAL'
  assignedCollaboratorId: integer("assigned_collaborator_id").references(() => nexusCollaborators.id, { onDelete: 'set null' }),
  escalatedAt: timestamp("escalated_at"),
  version: integer("version").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
}, (t) => ({
  orgConversationUnique: uniqueIndex("hermes_conv_unique").on(t.organizationId, t.conversationId),
  orgStatusIdx: index("hermes_conv_org_status_idx").on(t.organizationId, t.status),
}));

export const hermesEscalations = pgTable("hermes_escalations", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: varchar("organization_id", { length: 256 }).notNull().references(() => projects.slug, { onDelete: 'cascade' }),
  conversationId: varchar("conversation_id", { length: 256 }).notNull(),
  actorId: varchar("actor_id", { length: 256 }),
  channel: varchar("channel", { length: 50 }).notNull().default('TELEGRAM'), // 'TELEGRAM' | 'WHATSAPP' | 'WEB' | 'API'
  reason: varchar("reason", { length: 100 }).notNull(), // 'FRUSTRATION' | 'USER_REQUEST' | 'POLICY_VIOLATION' | 'KNOWLEDGE_GAP' | 'MANUAL'
  status: varchar("status", { length: 50 }).notNull().default('PENDING'), // 'PENDING' | 'IN_PROGRESS' | 'RESOLVED'
  notes: text("notes"),
  resolvedBy: varchar("resolved_by", { length: 256 }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
  resolvedAt: timestamp("resolved_at"),
}, (t) => ({
  orgStatusIdx: index("hermes_escalations_org_status_idx").on(t.organizationId, t.status),
  orgConvIdx: index("hermes_escalations_org_conv_idx").on(t.organizationId, t.conversationId),
}));

export const hermesConversationMessages = pgTable("hermes_conversation_messages", {
  id: varchar("id", { length: 256 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 256 }).notNull().references(() => projects.slug, { onDelete: 'cascade' }),
  conversationId: varchar("conversation_id", { length: 256 }).notNull(),
  role: varchar("role", { length: 50 }).notNull(), // 'USER' | 'ASSISTANT' | 'SYSTEM' | 'OPERATOR'
  content: text("content").notNull(),
  sequence: integer("sequence").notNull(),
  idempotencyKey: varchar("idempotency_key", { length: 256 }).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (t) => ({
  orgConversationIdx: index("hermes_conv_msg_org_conv_idx").on(t.organizationId, t.conversationId),
  orgConversationSeqIdx: uniqueIndex("hermes_conv_msg_seq_idx").on(t.organizationId, t.conversationId, t.sequence),
  orgIdempotencyUnique: uniqueIndex("hermes_conv_msg_idem_idx").on(t.organizationId, t.idempotencyKey),
}));

export const hermesCanonicalMemory = pgTable("hermes_canonical_memory", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: varchar("organization_id", { length: 256 }).notNull().references(() => projects.slug, { onDelete: 'cascade' }),
  identityId: uuid("identity_id").notNull().references(() => marketingIdentities.id, { onDelete: 'cascade' }),
  type: varchar("type", { length: 50 }).notNull(), // 'FACT' | 'PREFERENCE' | 'GOAL' | 'CONTEXT' | 'INFERENCE'
  content: text("content").notNull(),
  source: varchar("source", { length: 100 }), // The string representation of the source
  sourceType: varchar("source_type", { length: 50 }).notNull(), // 'USER_MESSAGE' | 'SYSTEM_EVENT' | 'DOCUMENT' | 'TOOL_RESULT' | 'ADMIN_ASSERTION'
  sourceConversationId: varchar("source_conversation_id", { length: 256 }),
  sourceMessageId: varchar("source_message_id", { length: 256 }),
  confidence: integer("confidence"), // Nullable. Computed by memory policy or LLM heuristic.
  status: varchar("status", { length: 50 }).notNull().default('ACTIVE'), // 'ACTIVE' | 'SUPERSEDED' | 'REVOKED' | 'EXPIRED'
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
  expiresAt: timestamp("expires_at"),
  metadata: jsonb("metadata"),
}, (t) => ({
  orgIdentityIdx: index("hermes_memory_org_ident_idx").on(t.organizationId, t.identityId),
  orgIdentityStatusIdx: index("hermes_memory_org_ident_status_idx").on(t.organizationId, t.identityId, t.status),
  typeIdx: index("hermes_memory_type_idx").on(t.type),
}));

// --- PHASE 7: HERMES JOURNEYS (DYNAMIC GOAL ENGINE) ---

export const hermesJourneys = pgTable("hermes_journeys", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: varchar("organization_id", { length: 256 }).notNull().references(() => projects.slug, { onDelete: 'cascade' }),
  name: varchar("name", { length: 256 }).notNull(),
  description: text("description"),
  version: integer("version").notNull().default(1),
  status: varchar("status", { length: 50 }).notNull().default('ACTIVE'), // 'ACTIVE', 'INACTIVE'
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
}, (t) => ({
  orgIdx: index("hermes_journeys_org_idx").on(t.organizationId),
}));

export const hermesJourneyStages = pgTable("hermes_journey_stages", {
  id: uuid("id").primaryKey().defaultRandom(),
  journeyId: uuid("journey_id").notNull().references(() => hermesJourneys.id, { onDelete: 'cascade' }),
  name: varchar("name", { length: 256 }).notNull(),
  orderIndex: integer("order_index").notNull(),
  objectives: jsonb("objectives").notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
}, (t) => ({
  journeyIdx: index("hermes_journey_stages_journey_idx").on(t.journeyId),
}));

export const hermesJourneyTransitions = pgTable("hermes_journey_transitions", {
  id: uuid("id").primaryKey().defaultRandom(),
  journeyId: uuid("journey_id").notNull().references(() => hermesJourneys.id, { onDelete: 'cascade' }),
  fromStageId: varchar("from_stage_id", { length: 256 }).notNull(), // can be 'ANY' or an actual stage UUID
  toStageId: varchar("to_stage_id", { length: 256 }).notNull(),     // can be 'COMPLETE', 'ABORT', or stage UUID
  trigger: varchar("trigger", { length: 256 }),
  condition: text("condition"),
  priority: integer("priority").notNull().default(0),
  status: varchar("status", { length: 50 }).notNull().default('ACTIVE'),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
}, (t) => ({
  journeyIdx: index("hermes_journey_transitions_journey_idx").on(t.journeyId),
}));

export const hermesActorJourneys = pgTable("hermes_actor_journeys", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: varchar("organization_id", { length: 256 }).notNull(),
  actorId: varchar("actor_id", { length: 256 }).notNull(),
  journeyId: uuid("journey_id").notNull().references(() => hermesJourneys.id),
  journeyVersion: integer("journey_version").notNull(),
  currentStageId: varchar("current_stage_id", { length: 256 }).notNull(),
  status: varchar("status", { length: 50 }).notNull().default('IN_PROGRESS'), // 'IN_PROGRESS', 'COMPLETED', 'ABORTED'
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  lastAdvancedAt: timestamp("last_advanced_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (t) => ({
  orgActorJourneyUniq: uniqueIndex("hermes_actor_journeys_org_actor_journey_uniq").on(t.organizationId, t.actorId, t.journeyId),
  orgActorIdx: uniqueIndex("hermes_actor_journeys_org_actor_idx").on(t.organizationId, t.actorId).where(sql`${t.status} = 'IN_PROGRESS'`),
  journeyIdx: index("hermes_actor_journeys_journey_idx").on(t.journeyId),
}));

export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "active",
  "grace_period",
  "suspended",
  "canceled",
  "trialing"
]);

export const hermesSubscriptions = pgTable("hermes_subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: integer("project_id").notNull().references(() => projects.id, { onDelete: 'cascade' }),
  status: subscriptionStatusEnum("status").default('active').notNull(),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }).notNull(),
  gracePeriodEnd: timestamp("grace_period_end", { withTimezone: true }),
  metadata: jsonb("metadata").default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
}, (t) => ({
  projectIdx: index("hermes_subscriptions_project_idx").on(t.projectId),
}));

export const hermesSubscriptionsRelations = relations(hermesSubscriptions, ({ one }) => ({
  project: one(projects, {
    fields: [hermesSubscriptions.projectId],
    references: [projects.id],
  }),
}));

// ── PANDORA'S ACADEMY CONTROL PLANE PERSISTENCE ─────────────────────────────

export const academyCandidates = pgTable("academy_candidates", {
  id: varchar("id", { length: 128 }).primaryKey(),
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).notNull().default('pandoras'),
  name: varchar("name", { length: 256 }).notNull(),
  email: varchar("email", { length: 256 }).notNull(),
  phone: varchar("phone", { length: 64 }),
  targetRole: varchar("target_role", { length: 64 }).notNull().default('COO'),
  attendanceStatus: varchar("attendance_status", { length: 64 }).notNull().default('INVITED'), // 'INVITED', 'IN_PROGRESS', 'CERTIFIED', 'FAILED'
  latestAttemptId: varchar("latest_attempt_id", { length: 128 }),
  latestScore: integer("latest_score"),
  latestCertificationId: varchar("latest_certification_id", { length: 128 }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().$onUpdate(() => new Date()).notNull(),
// }, (t) => ({
//   orgIdx: index("academy_candidates_org_idx").on(t.canonicalOrgId),
//   emailIdx: index("academy_candidates_email_idx").on(t.email),
//   statusIdx: index("academy_candidates_status_idx").on(t.attendanceStatus),
// }));
});

export const academyInvitations = pgTable("academy_invitations", {
  token: varchar("token", { length: 128 }).primaryKey(),
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).notNull().default('pandoras'),
  candidateId: varchar("candidate_id", { length: 128 }).notNull().references(() => academyCandidates.id, { onDelete: 'cascade' }),
  status: varchar("status", { length: 64 }).notNull().default('PENDING'), // 'PENDING', 'USED', 'EXPIRED', 'REVOKED'
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
// }, (t) => ({
//   orgIdx: index("academy_invitations_org_idx").on(t.canonicalOrgId),
//   candidateIdx: index("academy_invitations_candidate_idx").on(t.candidateId),
//   statusIdx: index("academy_invitations_status_idx").on(t.status),
// }));
});

export const academyAssessments = pgTable("academy_assessments", {
  id: varchar("id", { length: 128 }).primaryKey(),
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).notNull().default('pandoras'),
  candidateId: varchar("candidate_id", { length: 128 }).notNull().references(() => academyCandidates.id, { onDelete: 'cascade' }),
  programId: varchar("program_id", { length: 128 }).notNull(),
  curriculumVersion: integer("curriculum_version").notNull().default(2),
  knowledgeSnapshotHash: varchar("knowledge_snapshot_hash", { length: 128 }).notNull(),
  status: varchar("status", { length: 64 }).notNull().default('IN_PROGRESS'), // 'IN_PROGRESS', 'COMPLETED', 'CERTIFIED', 'FAILED'
  overallReadinessScore: integer("overall_readiness_score"),
  answers: jsonb("answers").notNull().default([]),
  evaluations: jsonb("evaluations").notNull().default([]),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  finalizedAt: timestamp("finalized_at", { withTimezone: true }),
// }, (t) => ({
// // orgIdx: index("academy_assessments_org_idx").on(t.canonicalOrgId),
//   candidateIdx: index("academy_assessments_candidate_idx").on(t.candidateId),
//   statusIdx: index("academy_assessments_status_idx").on(t.status),
// }));
});

export const academyCertifications = pgTable("academy_certifications", {
  id: varchar("id", { length: 128 }).primaryKey(),
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).notNull().default('pandoras'),
  candidateId: varchar("candidate_id", { length: 128 }).notNull().references(() => academyCandidates.id, { onDelete: 'cascade' }),
  candidateName: varchar("candidate_name", { length: 256 }).notNull(),
  assessmentId: varchar("assessment_id", { length: 128 }).notNull().references(() => academyAssessments.id, { onDelete: 'cascade' }),
  programId: varchar("program_id", { length: 128 }).notNull(),
  readinessScore: integer("readiness_score").notNull(),
  competencySummary: jsonb("competency_summary"),
  knowledgeSnapshotHash: varchar("knowledge_snapshot_hash", { length: 128 }),
  curriculumVersion: integer("curriculum_version").default(2),
  certificateHash: varchar("certificate_hash", { length: 128 }).notNull(),
  issuer: varchar("issuer", { length: 256 }).notNull(),
  issuedAt: timestamp("issued_at", { withTimezone: true }).defaultNow().notNull(),
  validUntil: timestamp("valid_until", { withTimezone: true }),
  ipfsCid: varchar("ipfs_cid", { length: 255 }),
  ipfsUri: varchar("ipfs_uri", { length: 512 }),
  signedByAddress: varchar("signed_by_address", { length: 42 }),
  agentSignature: text("agent_signature"),
  rubricSnapshotCid: varchar("rubric_snapshot_cid", { length: 255 }),
// }, (t) => ({
//   orgIdx: index("academy_certifications_org_idx").on(t.canonicalOrgId),
//   candidateIdx: index("academy_certifications_candidate_idx").on(t.candidateId),
//   assessmentIdx: index("academy_certifications_assessment_idx").on(t.assessmentId),
//   ipfsCidIdx: index("academy_certifications_ipfs_cid_idx").on(t.ipfsCid),
// }));
});

export const hermesIdentities = pgTable("hermes_identities", {
  id: varchar("id", { length: 100 }).primaryKey(),
  publicAddress: varchar("public_address", { length: 42 }).notNull().unique(),
  tenantId: varchar("tenant_id", { length: 100 }).notNull(),
  instanceId: varchar("instance_id", { length: 100 }).notNull(),
  capabilities: jsonb("capabilities").notNull().default([]),
  policyHash: varchar("policy_hash", { length: 64 }).notNull(),
  status: varchar("status", { length: 50 }).notNull().default('ACTIVE'), // 'ACTIVE' | 'REVOKED' | 'ROTATED'
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (t) => ({
  tenantIdx: index("hermes_identities_tenant_idx").on(t.tenantId),
  addressIdx: index("hermes_identities_address_idx").on(t.publicAddress),
}));

export const hermesKnowledgeRegistry = pgTable("hermes_knowledge_registry", {
  id: varchar("id", { length: 255 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 255 }).notNull(),
  domain: varchar("domain", { length: 100 }).notNull(),
  artifactId: varchar("artifact_id", { length: 255 }).notNull(),
  classification: varchar("classification", { length: 50 }).notNull(),
  version: integer("version").notNull().default(1),
  contentHash: varchar("content_hash", { length: 64 }).notNull(),
  ciphertextHash: varchar("ciphertext_hash", { length: 64 }),
  ipfsCid: varchar("ipfs_cid", { length: 255 }).notNull(),
  backupIpfsCid: varchar("backup_ipfs_cid", { length: 255 }),
  ipfsUri: varchar("ipfs_uri", { length: 512 }).notNull(),
  aadBinding: text("aad_binding"),
  merkleRoot: varchar("merkle_root", { length: 64 }),
  signedByAddress: varchar("signed_by_address", { length: 42 }).notNull(),
  agentSignature: text("agent_signature").notNull(),
  governanceStatus: varchar("governance_status", { length: 50 }).notNull().default('ACTIVE'),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  tenantDomainIdx: index("hermes_kr_tenant_domain_idx").on(t.tenantId, t.domain, t.governanceStatus),
  artifactVersionIdx: index("hermes_kr_artifact_version_idx").on(t.tenantId, t.artifactId, t.version),
  cidIdx: index("hermes_kr_cid_idx").on(t.ipfsCid),
}));

/**
 * Propuestas de comunidad (ADR-019).
 *
 * Guarda el texto que se aprobará: sin esto, la aprobación sólo tendría un
 * "por qué" y no habría nada que ejecutar. `posts` es el contenido propuesto.
 */
export const communityProposals = pgTable("community_proposals", {
  id: varchar("id", { length: 64 }).primaryKey(),
  canonicalOrgId: varchar("canonical_org_id", { length: 255 }).notNull(),
  projectId: integer("project_id").notNull(),
  proposalKey: varchar("proposal_key", { length: 120 }).notNull(),
  intent: text("intent"),
  posts: jsonb("posts").$type<Array<{
    channel: string;
    text: string;
    platform?: 'discord' | 'instagram' | 'facebook';
    imageUrl?: string;
    /** Varias imágenes = carrusel (2–10). `imageUrl` se mantiene por compatibilidad. */
    imageUrls?: string[];
    /** true cuando la pieza es video (reel). */
    video?: boolean;
    code?: string;
  }>>().notNull(),
  approvalId: varchar("approval_id", { length: 64 }),
  status: varchar("status", { length: 24 }).notNull().default('PENDING'),
  requestedBy: varchar("requested_by", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  executedAt: timestamp("executed_at", { withTimezone: true }),
  result: jsonb("result"),
}, (t) => ({
  orgKeyUq: uniqueIndex("community_proposals_org_key_uq").on(t.canonicalOrgId, t.proposalKey),
  approvalIdx: index("community_proposals_approval_idx").on(t.approvalId),
  statusIdx: index("community_proposals_status_idx").on(t.canonicalOrgId, t.status),
}));

/**
 * Identidad criptográfica POR TENANT (gap 1).
 *
 * Antes todas las filas del registro firmaban con una sola
 * `HERMES_IDENTITY_PRIVATE_KEY`, así que el sello probaba quién operó, no de
 * quién era el conocimiento. Cada tenant tiene ahora su propio par de llaves;
 * la privada se guarda cifrada con la KEK (AES-256-GCM) y nunca se expone.
 */
export const tenantSigningKeys = pgTable("tenant_signing_keys", {
  id: varchar("id", { length: 255 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 255 }).notNull().unique(),
  address: varchar("address", { length: 42 }).notNull(),
  encryptedPrivateKey: text("encrypted_private_key").notNull(),
  keyVersion: integer("key_version").notNull().default(1),
  status: varchar("status", { length: 24 }).notNull().default('ACTIVE'),
  createdBy: varchar("created_by", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  rotatedAt: timestamp("rotated_at", { withTimezone: true }),
});

/**
 * Seguro contra pérdida de bloques (gap 4).
 *
 * Guarda el SOBRE CIFRADO (no el plaintext) de cada artefacto del vault. Si el
 * nodo Kubo pierde el bloque —reinicio sin volumen, GC, desastre— se puede
 * re-fijar desde aquí con los mismos bytes, y por tanto con el MISMO CID, sin
 * depender de Pinata ni de la red.
 */
export const knowledgeVaultBlobs = pgTable("knowledge_vault_blobs", {
  id: varchar("id", { length: 255 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 255 }).notNull(),
  artifactId: varchar("artifact_id", { length: 255 }).notNull(),
  version: integer("version").notNull().default(1),
  cid: varchar("cid", { length: 255 }).notNull(),
  contentHash: varchar("content_hash", { length: 64 }).notNull(),
  ciphertextHash: varchar("ciphertext_hash", { length: 64 }).notNull(),
  envelopeJson: text("envelope_json").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  tenantArtifactUq: uniqueIndex("knowledge_vault_blobs_tenant_artifact_uq").on(t.tenantId, t.artifactId),
  cidIdx: index("knowledge_vault_blobs_cid_idx").on(t.cid),
}));

export const hermesClaimContracts = pgTable("hermes_claim_contracts", {
  id: varchar("id", { length: 255 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 255 }).notNull(),
  version: integer("version").notNull().default(1),
  contractHash: varchar("contract_hash", { length: 64 }).notNull(),
  ipfsCid: varchar("ipfs_cid", { length: 255 }).notNull(),
  backupIpfsCid: varchar("backup_ipfs_cid", { length: 255 }),
  ipfsUri: varchar("ipfs_uri", { length: 512 }).notNull(),
  claims: jsonb("claims").notNull().default([]),
  signedByAddress: varchar("signed_by_address", { length: 42 }).notNull(),
  agentSignature: text("agent_signature").notNull(),
  governanceStatus: varchar("governance_status", { length: 50 }).notNull().default('ACTIVE'),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  tenantVersionIdx: uniqueIndex("hermes_cc_tenant_version_idx").on(t.tenantId, t.version),
  cidIdx: index("hermes_cc_cid_idx").on(t.ipfsCid),
}));

// ============================================================================
// 📜 SOVEREIGN DOCUMENT EXECUTION & DEAL ENVELOPES (ETAPA 1)
// ============================================================================

export const dealEnvelopes = pgTable("deal_envelopes", {
  id: uuid("id").defaultRandom().primaryKey(),
  organizationId: varchar("organization_id", { length: 256 }).notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  description: text("description"),
  documentHash: varchar("document_hash", { length: 64 }).notNull(),
  canonicalDocumentCid: varchar("canonical_document_cid", { length: 255 }).notNull(),
  backupDocumentCid: varchar("backup_document_cid", { length: 255 }),
  documentVersion: integer("document_version").notNull().default(1),
  documentSize: integer("document_size").notNull(),
  mimeType: varchar("mime_type", { length: 50 }).notNull().default('application/pdf'),
  signingPolicy: varchar("signing_policy", { length: 50 }).notNull().default('PARALLEL'), // PARALLEL | SEQUENTIAL | M_OF_N
  thresholdM: integer("threshold_m"),
  signers: jsonb("signers").notNull().default([]), // SignerParticipant[]
  status: varchar("status", { length: 50 }).notNull().default('DRAFT'), // DRAFT | PENDING_SIGNATURES | COMPLETED | DECLINED | REVOKED | EXPIRED
  evidencePackageCid: varchar("evidence_package_cid", { length: 255 }),
  blockchainEvidence: jsonb("blockchain_evidence"), // BlockchainEvidence
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
});

// ── PANDORA'S A2A v1.1 CAPABILITY GOVERNANCE & MEDIA ARTIFACTS ───────────────

export const hermesCapabilityGrants = pgTable("hermes_capability_grants", {
  id: varchar("id", { length: 128 }).primaryKey(),
  grantId: varchar("grant_id", { length: 128 }).notNull(),
  tenantId: varchar("tenant_id", { length: 128 }).notNull(),
  issuerAgentId: varchar("issuer_agent_id", { length: 64 }).notNull().default('pandoras'),
  granteeAgentId: varchar("grantee_agent_id", { length: 64 }).notNull().default('sofia'),
  capability: varchar("capability", { length: 128 }).notNull(), // 'media.image.create', 'media.video.create', etc.
  status: varchar("status", { length: 32 }).notNull().default('ACTIVE'), // 'ACTIVE', 'SUSPENDED', 'REVOKED', 'EXPIRED'
  constraintsJson: jsonb("constraints_json"),
  issuedAt: timestamp("issued_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdBy: varchar("created_by", { length: 128 }),
  updatedBy: varchar("updated_by", { length: 128 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  tenantCapStatusIdx: index("hermes_cap_grant_tcs_idx").on(t.tenantId, t.capability, t.status),
  grantIdIdx: uniqueIndex("hermes_cap_grant_id_unique").on(t.grantId),
}));

export const hermesMediaRequests = pgTable("hermes_media_requests", {
  id: varchar("id", { length: 128 }).primaryKey(),
  requestId: varchar("request_id", { length: 128 }).notNull(),
  correlationId: varchar("correlation_id", { length: 128 }),
  tenantId: varchar("tenant_id", { length: 128 }).notNull(),
  idempotencyKey: varchar("idempotency_key", { length: 256 }),
  capability: varchar("capability", { length: 128 }).notNull(),
  requestedBy: varchar("requested_by", { length: 128 }),
  provider: varchar("provider", { length: 64 }).default('sofia'),
  status: varchar("status", { length: 32 }).notNull().default('REQUESTED'), // 'REQUESTED', 'ACCEPTED', 'PROCESSING', 'COMPLETED', 'REJECTED', 'FAILED', 'CANCELLED'
  prompt: text("prompt"),
  briefJson: jsonb("brief_json"),
  artifactId: varchar("artifact_id", { length: 128 }),
  failureCode: varchar("failure_code", { length: 64 }),
  failureMessage: text("failure_message"),
  reconciliationAttempts: integer("reconciliation_attempts").default(0).notNull(),
  lastReconciledAt: timestamp("last_reconciled_at", { withTimezone: true }),
  nextReconciliationAt: timestamp("next_reconciliation_at", { withTimezone: true }),
  reconciliationLockUntil: timestamp("reconciliation_lock_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (t) => ({
  tenantStatusIdx: index("hermes_media_req_ts_idx").on(t.tenantId, t.status),
  requestIdIdx: uniqueIndex("hermes_media_req_id_unique").on(t.requestId),
  tenantIdempotencyIdx: uniqueIndex("hermes_media_req_tenant_idem_unique").on(t.tenantId, t.idempotencyKey),
  reconciliationIdx: index("hermes_media_req_reconcile_idx").on(t.status, t.nextReconciliationAt),
}));

export const hermesGenerationAttempts = pgTable("hermes_generation_attempts", {
  id: varchar("id", { length: 128 }).primaryKey(),
  requestId: varchar("request_id", { length: 128 }).notNull().references(() => hermesMediaRequests.id, { onDelete: 'cascade' }),
  tenantId: varchar("tenant_id", { length: 128 }).notNull(),
  attemptNumber: integer("attempt_number").notNull().default(1),
  provider: varchar("provider", { length: 64 }).notNull(), // 'sofia', 'runpod'
  executionId: varchar("execution_id", { length: 128 }),
  status: varchar("status", { length: 32 }).notNull().default('DISPATCHING'), // 'DISPATCHING', 'ACKNOWLEDGED', 'EXECUTING', 'COMPLETED', 'FAILED', 'UNKNOWN'
  computeSeconds: decimal("compute_seconds", { precision: 8, scale: 3 }).default("0.000"),
  rawCostUsd: decimal("raw_cost_usd", { precision: 10, scale: 5 }).default("0.00000"),
  markupCostUsd: decimal("markup_cost_usd", { precision: 10, scale: 5 }).default("0.00000"),
  totalChargedUsd: decimal("total_charged_usd", { precision: 10, scale: 5 }).default("0.00000"),
  artifactId: varchar("artifact_id", { length: 128 }),
  errorCode: varchar("error_code", { length: 64 }),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  requestAttemptIdx: uniqueIndex("hermes_gen_attempt_req_num_idx").on(t.requestId, t.attemptNumber),
  tenantReqIdx: index("hermes_gen_attempt_tenant_idx").on(t.tenantId, t.requestId),
}));

export type HermesGenerationAttempt = typeof hermesGenerationAttempts.$inferSelect;
export type NewHermesGenerationAttempt = typeof hermesGenerationAttempts.$inferInsert;

export const hermesArtifacts = pgTable("hermes_artifacts", {
  id: varchar("id", { length: 128 }).primaryKey(),
  artifactId: varchar("artifact_id", { length: 128 }).notNull(),
  tenantId: varchar("tenant_id", { length: 128 }).notNull(),
  sourceAgent: varchar("source_agent", { length: 64 }).notNull().default('sofia'),
  producer: varchar("producer", { length: 64 }).default('pixel'),
  artifactType: varchar("artifact_type", { length: 64 }).notNull(), // 'image', 'video', 'copy', 'newsletter', 'podcast', 'research_report'
  title: varchar("title", { length: 256 }),
  // Nullable: un artefacto puede existir sin estar pinneado. NUNCA se inventa un CID.
  cid: varchar("cid", { length: 256 }),
  ipfsUri: varchar("ipfs_uri", { length: 512 }),
  sha256: varchar("sha256", { length: 128 }).notNull(),
  mimeType: varchar("mime_type", { length: 128 }).notNull().default('image/png'),
  sizeBytes: integer("size_bytes"),
  provenanceJson: jsonb("provenance_json"),
  metadataJson: jsonb("metadata_json"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  tenantTypeIdx: index("hermes_artifacts_tt_idx").on(t.tenantId, t.artifactType),
  tenantCidIdx: uniqueIndex("hermes_artifacts_tenant_cid_unique").on(t.tenantId, t.cid),
}));

// ════════════════════════════════════════════════════════════════════════════════
// P0.3 — MEDIA DELIVERY: almacenamiento físico, versiones de negocio, eventos y
// tokens de entrega. Aditivo: NO altera `hermes_artifacts`.
//
// Separación de responsabilidades (una sola fuente de verdad por dimensión):
//  - `hermes_artifact_versions` → estado de NEGOCIO por versión (revisión/aprobación).
//  - `hermes_artifact_storage`  → estado FÍSICO por versión (proveedor, clave, hash).
//  - `hermes_artifact_events`   → bitácora inmutable (append-only).
//  - `hermes_artifact_delivery_tokens` → tokens de entrega revocables.
//
// `hermes_artifacts.artifact_id` NO es único (solo el PK `id` lo es), por eso la
// relación es lógica (índice), no un FK duro.
// ════════════════════════════════════════════════════════════════════════════════

export const hermesArtifactVersions = pgTable("hermes_artifact_versions", {
  id: varchar("id", { length: 128 }).primaryKey(),
  artifactId: varchar("artifact_id", { length: 128 }).notNull(),
  // Tenant desnormalizado: permite aislar y filtrar por organización sin join.
  tenantId: varchar("tenant_id", { length: 128 }).notNull(),
  version: integer("version").notNull(),
  // Estado de NEGOCIO de esta versión (nunca el físico).
  status: varchar("status", { length: 32 }).notNull().default('draft'), // draft|in_review|approved|rejected|published|replaced
  sha256: varchar("sha256", { length: 64 }).notNull(),
  sizeBytes: integer("size_bytes"),
  contentType: varchar("content_type", { length: 255 }),
  // Identidad que creó la versión: máquina (API key) o humano (sesión).
  createdByKind: varchar("created_by_kind", { length: 16 }).notNull(), // human|api_key|system
  createdById: varchar("created_by_id", { length: 128 }).notNull(),
  // Sujeto humano resoluble (dueño de la API key) para la regla de aprobador distinto.
  createdByOwnerId: varchar("created_by_owner_id", { length: 128 }),
  approvedByKind: varchar("approved_by_kind", { length: 16 }), // siempre 'human'
  approvedById: varchar("approved_by_id", { length: 128 }),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  // Último editor humano: la aprobación debe ser de una identidad distinta.
  lastEditedByKind: varchar("last_edited_by_kind", { length: 16 }),
  lastEditedById: varchar("last_edited_by_id", { length: 128 }),
  rejectedReason: text("rejected_reason"),
  replacedByVersion: integer("replaced_by_version"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  artifactVersionUnique: uniqueIndex("hermes_artifact_versions_av_unique").on(t.artifactId, t.version),
  artifactStatusIdx: index("hermes_artifact_versions_status_idx").on(t.artifactId, t.status),
  tenantIdx: index("hermes_artifact_versions_tenant_idx").on(t.tenantId),
}));

export const hermesArtifactStorage = pgTable("hermes_artifact_storage", {
  id: varchar("id", { length: 128 }).primaryKey(),
  artifactId: varchar("artifact_id", { length: 128 }).notNull(),
  version: integer("version").notNull(),
  // Estado FÍSICO. `deleted` SOLO si el proveedor lo confirmó.
  physicalState: varchar("physical_state", { length: 32 }).notNull().default('stored'), // stored|deletion_pending|deleted|missing
  provider: varchar("provider", { length: 32 }).notNull(), // blob|ipfs
  storageKey: varchar("storage_key", { length: 1024 }).notNull(),
  storageUrl: text("storage_url"),
  sha256: varchar("sha256", { length: 64 }).notNull(),
  sizeBytes: integer("size_bytes"),
  contentType: varchar("content_type", { length: 255 }),
  lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }),
  reconciliationNote: text("reconciliation_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  artifactVersionUnique: uniqueIndex("hermes_artifact_storage_av_unique").on(t.artifactId, t.version),
  providerKeyIdx: index("hermes_artifact_storage_provider_key_idx").on(t.provider, t.storageKey),
  physicalStateIdx: index("hermes_artifact_storage_state_idx").on(t.physicalState),
}));

export const hermesArtifactEvents = pgTable("hermes_artifact_events", {
  id: varchar("id", { length: 128 }).primaryKey(),
  artifactId: varchar("artifact_id", { length: 128 }).notNull(),
  version: integer("version"),
  type: varchar("type", { length: 32 }).notNull(), // generated|stored|submitted|approved|rejected|published|unpublished|deleted|replaced|delivered|revoked
  actorKind: varchar("actor_kind", { length: 16 }).notNull(), // human|api_key|system
  actorId: varchar("actor_id", { length: 128 }).notNull(),
  previousState: varchar("previous_state", { length: 32 }),
  newState: varchar("new_state", { length: 32 }),
  reason: text("reason"),
  metadataJson: jsonb("metadata_json"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  artifactCreatedIdx: index("hermes_artifact_events_artifact_idx").on(t.artifactId, t.createdAt),
}));

export const hermesArtifactDeliveryTokens = pgTable("hermes_artifact_delivery_tokens", {
  // `jti` del token (no se guarda el token en claro).
  id: varchar("id", { length: 128 }).primaryKey(),
  artifactId: varchar("artifact_id", { length: 128 }).notNull(),
  version: integer("version").notNull(),
  tenantId: varchar("tenant_id", { length: 128 }).notNull(),
  issuedByKind: varchar("issued_by_kind", { length: 16 }).notNull(), // api_key|human
  issuedById: varchar("issued_by_id", { length: 128 }).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  useCount: integer("use_count").notNull().default(0),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  artifactIdx: index("hermes_artifact_delivery_tokens_artifact_idx").on(t.artifactId, t.version),
  tenantIdx: index("hermes_artifact_delivery_tokens_tenant_idx").on(t.tenantId),
}));

// ════════════════════════════════════════════════════════════════════════════════
// P0.1 — AUTORIZACIÓN DE TENANT (operadores humanos) y PERTENENCIA A EQUIPO.
//
// `hermes_capability_grants` es AGENTE↔AGENTE (grantee_agent_id) y NO representa
// operadores humanos: no se reutiliza para esta autoridad.
//
// Las solicitudes de reasignación reutilizan `nexus_action_requests` (sustrato de
// aprobaciones ya existente); no se crea una tabla paralela.
// ════════════════════════════════════════════════════════════════════════════════

export const tenantAuthorizationGrants = pgTable("tenant_authorization_grants", {
  id: varchar("id", { length: 128 }).primaryKey(),
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).notNull(),
  subjectKind: varchar("subject_kind", { length: 16 }).notNull().default('human'),
  subjectId: varchar("subject_id", { length: 128 }).notNull(),
  // SIEMPRE identificadores canónicos (canonicalizados al emitir).
  capabilities: jsonb("capabilities").$type<string[]>().notNull().default([]),
  scopeKind: varchar("scope_kind", { length: 16 }).notNull().default('organization'), // organization|project
  scopeProjectId: integer("scope_project_id"),
  issuedBy: varchar("issued_by", { length: 128 }).notNull(),
  issuedAt: timestamp("issued_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  approvalRequestId: varchar("approval_request_id", { length: 128 }),
}, (t) => ({
  orgSubjectIdx: index("tenant_auth_grants_org_subject_idx").on(t.canonicalOrgId, t.subjectId),
  activeIdx: index("tenant_auth_grants_active_idx").on(t.canonicalOrgId, t.revokedAt),
}));

export const nexusTeamMemberships = pgTable("nexus_team_memberships", {
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).notNull(),
  teamKey: varchar("team_key", { length: 128 }).notNull(),
  memberIdentity: varchar("member_identity", { length: 128 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.canonicalOrgId, t.teamKey, t.memberIdentity] }),
  memberIdx: index("nexus_team_memberships_member_idx").on(t.canonicalOrgId, t.memberIdentity),
}));

// ════════════════════════════════════════════════════════════════════════════════
// P0.2 — CRM MÍNIMO (Growth OS).
//
// Un pipeline por organización (`is_default`). `pipeline_id` ya está presente en
// oportunidades y etapas para evolucionar a múltiples pipelines sin migración
// destructiva.
//
// `clients` NO está particionado por organización, así que `client_id` en
// oportunidades queda sin uso verificable en v1 (se rechaza explícitamente).
// ════════════════════════════════════════════════════════════════════════════════

export const crmPipelines = pgTable("crm_pipelines", {
  id: varchar("id", { length: 128 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 256 }).notNull(),
  name: varchar("name", { length: 128 }).notNull(),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  defaultIdx: uniqueIndex("crm_pipelines_org_default_unique").on(t.organizationId, t.isDefault),
}));

export const crmStages = pgTable("crm_stages", {
  id: varchar("id", { length: 128 }).primaryKey(),
  pipelineId: varchar("pipeline_id", { length: 128 }).notNull(),
  key: varchar("key", { length: 64 }).notNull(),
  name: varchar("name", { length: 128 }).notNull(),
  position: integer("position").notNull(),
  kind: varchar("kind", { length: 16 }).notNull().default('open'), // open|won|lost
  requiresNextAction: boolean("requires_next_action").notNull().default(false),
}, (t) => ({
  pipelineKeyUnique: uniqueIndex("crm_stages_pipeline_key_unique").on(t.pipelineId, t.key),
  kindChk: index("crm_stages_pipeline_position_idx").on(t.pipelineId, t.position),
}));

export const crmOpportunities = pgTable("crm_opportunities", {
  id: varchar("id", { length: 128 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 256 }).notNull(),
  projectId: integer("project_id").notNull(),
  pipelineId: varchar("pipeline_id", { length: 128 }).notNull(),
  stageKey: varchar("stage_key", { length: 64 }).notNull(),
  leadId: uuid("lead_id"),
  clientId: text("client_id"),
  ownerCollaboratorId: varchar("owner_collaborator_id", { length: 128 }).notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  // ESTIMACIÓN. Nunca ingresos.
  estimatedValueUsd: decimal("estimated_value_usd", { precision: 14, scale: 2 }).notNull(),
  // Único valor que cuenta como ingreso. Solo se escribe al ganar.
  closedRevenueUsd: decimal("closed_revenue_usd", { precision: 14, scale: 2 }),
  currency: varchar("currency", { length: 8 }).notNull().default('USD'),
  source: varchar("source", { length: 32 }).notNull(),
  utmSource: varchar("utm_source", { length: 128 }),
  utmMedium: varchar("utm_medium", { length: 128 }),
  utmCampaign: varchar("utm_campaign", { length: 128 }),
  nextAction: varchar("next_action", { length: 256 }),
  nextActionAt: timestamp("next_action_at", { withTimezone: true }),
  lastContactAt: timestamp("last_contact_at", { withTimezone: true }),
  closedAt: timestamp("closed_at", { withTimezone: true }),
  closeReason: varchar("close_reason", { length: 256 }),
  originLockedAt: timestamp("origin_locked_at", { withTimezone: true }).defaultNow().notNull(),
  createdBy: varchar("created_by", { length: 128 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  orgStageIdx: index("crm_opportunities_org_stage_idx").on(t.organizationId, t.stageKey),
  orgOwnerIdx: index("crm_opportunities_org_owner_idx").on(t.organizationId, t.ownerCollaboratorId),
  nextActionIdx: index("crm_opportunities_next_action_idx").on(t.nextActionAt),
}));

export const crmActivities = pgTable("crm_activities", {
  id: varchar("id", { length: 128 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 256 }).notNull(),
  opportunityId: varchar("opportunity_id", { length: 128 }).notNull(),
  type: varchar("type", { length: 32 }).notNull(), // call|message|email|visit|note|stage_change|assignment
  authorCollaboratorId: varchar("author_collaborator_id", { length: 128 }).notNull(),
  content: text("content").notNull(),
  outcome: varchar("outcome", { length: 256 }),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
  metadata: jsonb("metadata"),
}, (t) => ({
  opportunityIdx: index("crm_activities_opportunity_idx").on(t.opportunityId, t.occurredAt),
  orgIdx: index("crm_activities_org_idx").on(t.organizationId),
}));

// P0.2 — Solicitudes de reasignación con aprobación.
//
// NO se reutiliza `nexus_action_requests` para este flujo: su `actor_identity_id`
// es un entero NOT NULL ligado a colaboradores/Telegram y su productor es un
// dispatcher de Telegram. La sesión de portal no expone un id humano numérico;
// forzar uno sería inventar identidad.
export const crmReassignmentRequests = pgTable("crm_reassignment_requests", {
  id: varchar("id", { length: 128 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 256 }).notNull(),
  opportunityId: varchar("opportunity_id", { length: 128 }).notNull(),
  ownerFrom: varchar("owner_from", { length: 128 }).notNull(),
  ownerTo: varchar("owner_to", { length: 128 }).notNull(),
  requestedBy: varchar("requested_by", { length: 128 }).notNull(),
  reason: text("reason"),
  status: varchar("status", { length: 32 }).notNull().default('pending'),
  decidedBy: varchar("decided_by", { length: 128 }),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  decisionNote: text("decision_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  orgStatusIdx: index("crm_reassignment_requests_org_status_idx").on(t.organizationId, t.status),
  opportunityIdx: index("crm_reassignment_requests_opportunity_idx").on(t.opportunityId),
}));

// P0.4 — Presupuesto COMPROMETIDO (separado del gasto real).
//
// Se mantiene en tabla propia a propósito: si compartiera tabla con el gasto real,
// un `SUM` descuidado contaminaría `ad_spend_actual` y el CPL. La separación física
// hace imposible ese error por accidente.
export const adBudgetCommitments = pgTable("ad_budget_commitments", {
  id: varchar("id", { length: 128 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 256 }).notNull(),
  platform: varchar("platform", { length: 32 }).notNull(), // meta|google|other
  periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
  periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
  amountUsd: decimal("amount_usd", { precision: 14, scale: 2 }).notNull(),
  approvedBy: varchar("approved_by", { length: 128 }).notNull(),
  approvalRequestId: varchar("approval_request_id", { length: 128 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  orgPeriodIdx: index("ad_budget_commitments_org_period_idx").on(t.organizationId, t.periodStart),
}));

// P0.4 — Reporting: gasto publicitario COMPROBADO y snapshots reproducibles.
//
// `ad_spend_actual` solo suma entradas con evidencia. Sin integración de Ads API:
// la captura es manual y auditada.
export const adSpendEntries = pgTable("ad_spend_entries", {
  id: varchar("id", { length: 128 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 256 }).notNull(),
  platform: varchar("platform", { length: 32 }).notNull(), // meta|google|other
  periodStart: timestamp("period_start", { withTimezone: true }).notNull(),
  periodEnd: timestamp("period_end", { withTimezone: true }).notNull(),
  amountUsd: decimal("amount_usd", { precision: 14, scale: 2 }).notNull(),
  evidenceType: varchar("evidence_type", { length: 32 }).notNull(), // invoice|screenshot|api
  evidenceRef: varchar("evidence_ref", { length: 512 }).notNull(),
  enteredBy: varchar("entered_by", { length: 128 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  orgPeriodIdx: index("ad_spend_entries_org_period_idx").on(t.organizationId, t.periodStart),
}));

export const reportSnapshots = pgTable("report_snapshots", {
  id: varchar("id", { length: 128 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 256 }).notNull(),
  weekStart: timestamp("week_start", { withTimezone: true }).notNull(),
  weekEnd: timestamp("week_end", { withTimezone: true }).notNull(),
  timezone: varchar("timezone", { length: 64 }).notNull(),
  ruleVersion: varchar("rule_version", { length: 32 }).notNull(),
  inputsHash: varchar("inputs_hash", { length: 64 }).notNull(),
  reportJson: jsonb("report_json").notNull(),
  generatedAt: timestamp("generated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  orgWeekIdx: uniqueIndex("report_snapshots_org_week_unique").on(
    t.organizationId,
    t.weekStart,
    t.inputsHash,
  ),
}));

export type NexusPermissionsOverride = Record<string, boolean>;

export type NexusProvisionStatus = 'ACTIVE' | 'PENDING' | 'REJECTED' | 'DISABLED';

// ── Nexus Collaborators (Magic Link Email Access & RBAC) ───────────────────────────────
/**
 * @deprecated Esta tabla será migrada enteramente a `users` mediante el sistema unificado
 * de roles y capabilities canónicos (Phase 3+). Actualmente relegada para flujos de onboarding heredados.
 *
 * `status` controla el pipeline de aprovisionamiento:
 * - PENDING  → auto-registro completado por magic link, espera aprobación de un admin.
 * - ACTIVE   → aprobado (default histórico para no romper colaboradores previos).
 * - REJECTED → rechazado por admin; sesiones denegadas.
 * - DISABLED → revocado por admin.
 */
export const nexusCollaborators = pgTable("nexus_collaborators", {
  id: serial("id").primaryKey(),
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).default("pandoras").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  token: varchar("token", { length: 128 }).notNull().unique(),
  role: varchar("role", { length: 32 }).default("COLLABORATOR").notNull(),
  permissions: jsonb("permissions").$type<NexusPermissionsOverride>().default({}),
  discordUserId: varchar("discord_user_id", { length: 255 }),
  whatsappPhone: varchar("whatsapp_phone", { length: 50 }),
  /**
   * Usuario canónico de la app al que pertenece este colaborador.
   *
   * La Agenda Soberana y Nexus viven en dos almacenes distintos
   * (`scheduling_slots` + `scheduling_bookings` frente a `meetings`), y el puente
   * entre ambos era el correo. Pero una persona puede existir en `users` con un
   * id de wallet y sin correo: ahí el correo no une nada.
   *
   * Esta columna declara el vínculo una vez, en lugar de adivinarlo. NULLABLE: la
   * resolución cae al correo cuando está vacía, así que no rompe a nadie.
   */
  userId: varchar("user_id", { length: 255 }).references(() => users.id, { onDelete: "set null" }),
  // ── Nexus TMA Channel Binding (Phase F2) ─────────────────────────────
  // Telegram channel identity. NULLABLE: only set when operator links their account.
  // INVARIANT: This is a channel binding, NOT an authority identity.
  // Authorization always re-validates via resolveEffectivePermissions().
  telegramUserId: varchar("telegram_user_id", { length: 64 }),
  telegramUsername: varchar("telegram_username", { length: 128 }),
  // ─────────────────────────────────────────────────────────────────────
  status: varchar("status", { length: 16 }).default("ACTIVE").notNull(),
  statusChangedAt: timestamp("status_changed_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  lastAccessAt: timestamp("last_access_at", { withTimezone: true }),
  /**
   * Wallet cuya LLAVE PRIVADA demostró control (firma del desafío). Es requisito
   * para que la política auto-apruebe un agente: registrar una address no prueba
   * nada.
   */
  verifiedWalletAddress: varchar("verified_wallet_address", { length: 64 }),
  walletVerifiedAt: timestamp("wallet_verified_at", { withTimezone: true }),
  /** Cupo de agentes A2A activos. Base 2; una ampliación aprobada lo sube. */
  agentQuota: integer("agent_quota").notNull().default(2),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  emailIdx: uniqueIndex("nexus_collaborators_email_unique").on(t.email),
  tokenIdx: uniqueIndex("nexus_collaborators_token_unique").on(t.token),
  // Unique index for O(1) Telegram auth lookup (NULL values excluded by Postgres)
  telegramUserIdIdx: uniqueIndex("nexus_collaborators_telegram_user_id_unique").on(t.telegramUserId),
}));

export type NexusCollaborator = typeof nexusCollaborators.$inferSelect;

/**
 * Solicitudes de acceso a módulos de Nexus (migración 0125).
 *
 * Bandeja única: Developer Hub, Deal Rooms, Settings, Academy… Antes el botón de
 * solicitud sólo mandaba un webhook a Discord y no quedaba registro, así que no
 * había nada que aprobar. Aprobar una solicitud otorga el permiso del módulo en
 * `nexus_collaborators.permissions`.
 */
export const nexusAccessRequests = pgTable("nexus_access_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  collaboratorId: integer("collaborator_id").notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  role: varchar("role", { length: 32 }).notNull().default("COLLABORATOR"),
  /** developer | dealRoom | settings | academy | cohorts … */
  module: varchar("module", { length: 64 }).notNull(),
  message: text("message"),
  status: varchar("status", { length: 16 }).notNull().default("PENDING"),
  requestedAt: timestamp("requested_at", { withTimezone: true }).defaultNow().notNull(),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  decidedBy: varchar("decided_by", { length: 255 }),
  decisionNote: text("decision_note"),
}, (t) => ({
  pendingUq: uniqueIndex("nexus_access_requests_pending_uq")
    .on(t.email, t.module)
    .where(sql`status = 'PENDING'`),
  statusIdx: index("nexus_access_requests_status_idx").on(t.status, t.requestedAt),
  collabIdx: index("nexus_access_requests_collab_idx").on(t.collaboratorId, t.requestedAt),
}));

export type NexusAccessRequest = typeof nexusAccessRequests.$inferSelect;

/**
 * Identidad de agente por colaborador (ADR-021, migración 0127).
 *
 * El agente cuelga de la identidad del colaborador (no es un modelo paralelo):
 * su clave se valida por petición y su delegación es intersección con los
 * permisos efectivos de esa persona, con expiración y aprobación del owner.
 */
export const agentKeys = pgTable("agent_keys", {
  id: uuid("id").defaultRandom().primaryKey(),
  collaboratorId: integer("collaborator_id").notNull(),
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).notNull().default("pandoras"),
  label: varchar("label", { length: 120 }).notNull(),
  /** Primeros caracteres, para reconocer la clave sin exponerla. */
  keyPrefix: varchar("key_prefix", { length: 24 }).notNull(),
  /** SHA-256 del secreto. El valor en claro se muestra una sola vez. */
  keyHash: varchar("key_hash", { length: 64 }).notNull().unique(),
  /** ACTIVE | SUSPENDED | REVOKED */
  status: varchar("status", { length: 16 }).notNull().default("ACTIVE"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  createdBy: varchar("created_by", { length: 255 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  revokeReason: text("revoke_reason"),
}, (t) => ({
  collabIdx: index("agent_keys_collab_idx").on(t.collaboratorId, t.createdAt),
  statusIdx: index("agent_keys_status_idx").on(t.status),
}));

export const agentDelegations = pgTable("agent_delegations", {
  id: uuid("id").defaultRandom().primaryKey(),
  agentKeyId: uuid("agent_key_id").notNull().references(() => agentKeys.id, { onDelete: "cascade" }),
  collaboratorId: integer("collaborator_id").notNull(),
  /** Módulos concedidos (subconjunto de los permisos del colaborador). */
  capabilities: jsonb("capabilities").$type<string[]>().notNull().default([]),
  /** { pods: string[], rooms: string[], projects: string[] } */
  scope: jsonb("scope").$type<Record<string, string[]>>().notNull().default({}),
  /** PENDING | ACTIVE | SUSPENDED | REVOKED */
  status: varchar("status", { length: 16 }).notNull().default("PENDING"),
  requestedBy: varchar("requested_by", { length: 255 }).notNull(),
  approvedBy: varchar("approved_by", { length: 255 }),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  revokeReason: text("revoke_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  keyIdx: index("agent_delegations_key_idx").on(t.agentKeyId, t.createdAt),
  statusIdx: index("agent_delegations_status_idx").on(t.status),
}));

export const agentLimits = pgTable("agent_limits", {
  agentKeyId: uuid("agent_key_id").primaryKey().references(() => agentKeys.id, { onDelete: "cascade" }),
  maxMutationsPerHour: integer("max_mutations_per_hour").notNull().default(60),
  maxOutboundMessagesPerDay: integer("max_outbound_messages_per_day").notNull().default(50),
  /** Acciones que siempre piden confirmación humana aunque estén delegadas. */
  requireApprovalFor: jsonb("require_approval_for").$type<string[]>().notNull().default(["deal.sign", "payment.*", "publish.*"]),
  autoSuspendOnAnomaly: boolean("auto_suspend_on_anomaly").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type AgentKey = typeof agentKeys.$inferSelect;
export type AgentDelegation = typeof agentDelegations.$inferSelect;
export type AgentLimits = typeof agentLimits.$inferSelect;

/**
 * Solicitud de identidad A2A (ADR-021 fase 4).
 *
 * El colaborador propone `agentId`, wallet y las capacidades que necesita; el
 * owner/admin aprueba sobre ESTA fila. Al aprobar se materializa `hermes_agents`
 * (con `capabilities` y `canonical_org_id`) y se emite el secreto **una vez**.
 *
 * Por qué una tabla propia y no `nexus_access_requests`: aquélla otorga módulos
 * del panel a personas; ésta crea credenciales de máquina con capacidades de
 * protocolo. Mezclarlas permitiría solicitar "developer" y recibir un agente.
 */
export const agentA2aRequests = pgTable("agent_a2a_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  collaboratorId: integer("collaborator_id").notNull(),
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).notNull(),
  agentId: varchar("agent_id", { length: 255 }).notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  walletAddress: varchar("wallet_address", { length: 255 }).notNull(),
  capabilities: jsonb("capabilities").$type<string[]>().notNull().default([]),
  /** AGENT (alta) | EXPANSION (más agentes o más días) */
  kind: varchar("kind", { length: 16 }).notNull().default("AGENT"),
  /** Para EXPANSION: qué se pide (más agentes, más días…). */
  escalation: jsonb("escalation").$type<Record<string, unknown> | null>(),
  /** PENDING | APPROVING | APPROVED | REJECTED */
  status: varchar("status", { length: 16 }).notNull().default("PENDING"),
  /** Versión de la política que aprobó sola (p. ej. 'a2a-v1'); NULL si fue humana. */
  policyVersion: varchar("policy_version", { length: 32 }),
  requestedBy: varchar("requested_by", { length: 255 }).notNull(),
  decidedBy: varchar("decided_by", { length: 255 }),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  decisionNote: text("decision_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  collabIdx: index("agent_a2a_requests_collab_idx").on(t.collaboratorId, t.createdAt),
  statusIdx: index("agent_a2a_requests_status_idx").on(t.status, t.createdAt),
}));

/**
 * Límites y contadores por agente A2A (no por `nxk_`): son credenciales distintas.
 * Ventanas fijas con reinicio perezoso: una escritura por mensaje, sin cron.
 */
export const a2aAgentLimits = pgTable("a2a_agent_limits", {
  agentId: varchar("agent_id", { length: 255 }).primaryKey(),
  maxMessagesPerHour: integer("max_messages_per_hour").notNull().default(120),
  maxMessagesPerDay: integer("max_messages_per_day").notNull().default(1000),
  usedThisHour: integer("used_this_hour").notNull().default(0),
  usedToday: integer("used_today").notNull().default(0),
  hourWindowStart: timestamp("hour_window_start", { withTimezone: true }),
  dayWindowStart: timestamp("day_window_start", { withTimezone: true }),
  suspendedAt: timestamp("suspended_at", { withTimezone: true }),
  suspendReason: text("suspend_reason"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type AgentA2aRequest = typeof agentA2aRequests.$inferSelect;
export type A2aAgentLimit = typeof a2aAgentLimits.$inferSelect;

/**
 * Recurso compartido con un colaborador, aprobado por **el dueño del recurso**
 * (ADR-021 fase 3, migración 0128).
 *
 * Sin share, un agente sólo ve lo público: el scope de su delegación no basta
 * para operar un pod o una sala que no le pertenecen.
 */
export const resourceShares = pgTable("resource_shares", {
  id: uuid("id").defaultRandom().primaryKey(),
  /** pod | room | project */
  resourceType: varchar("resource_type", { length: 24 }).notNull(),
  /** id interno o code/publicId del recurso. */
  resourceId: varchar("resource_id", { length: 128 }).notNull(),
  ownerOrgId: varchar("owner_org_id", { length: 256 }).notNull(),
  sharedWithCollabId: integer("shared_with_collab_id").notNull(),
  capabilities: jsonb("capabilities").$type<string[]>().notNull().default([]),
  /** ACTIVE | REVOKED | EXPIRED */
  status: varchar("status", { length: 16 }).notNull().default("ACTIVE"),
  approvedBy: varchar("approved_by", { length: 255 }).notNull(),
  approvedAt: timestamp("approved_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  revokeReason: text("revoke_reason"),
}, (t) => ({
  uniqueActive: uniqueIndex("resource_shares_unique")
    .on(t.resourceType, t.resourceId, t.sharedWithCollabId)
    .where(sql`status = 'ACTIVE'`),
  collabIdx: index("resource_shares_collab_idx").on(t.sharedWithCollabId, t.status),
}));

export type ResourceShare = typeof resourceShares.$inferSelect;

/**
 * Propuesta de un agente (ADR-021, migración 0129).
 *
 * El agente **no ejecuta**: propone. Un humano aprueba o rechaza. El conteo por
 * hora sobre esta tabla es el límite operativo de la fase 5.
 */
export const agentActionProposals = pgTable("agent_action_proposals", {
  id: uuid("id").defaultRandom().primaryKey(),
  agentKeyId: uuid("agent_key_id").notNull().references(() => agentKeys.id, { onDelete: "cascade" }),
  delegationId: uuid("delegation_id"),
  collaboratorId: integer("collaborator_id").notNull(),
  /** deal.update_status | pod.add_contact | … */
  action: varchar("action", { length: 64 }).notNull(),
  /** pod | room | project */
  resourceType: varchar("resource_type", { length: 24 }).notNull(),
  resourceId: varchar("resource_id", { length: 128 }).notNull(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull().default({}),
  /** PENDING | APPROVED | REJECTED | EXPIRED */
  status: varchar("status", { length: 16 }).notNull().default("PENDING"),
  proposedBy: varchar("proposed_by", { length: 255 }).notNull(),
  decidedBy: varchar("decided_by", { length: 255 }),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  decisionNote: text("decision_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  statusIdx: index("agent_action_proposals_status_idx").on(t.status, t.createdAt),
  keyIdx: index("agent_action_proposals_key_idx").on(t.agentKeyId, t.createdAt),
}));

export type AgentActionProposal = typeof agentActionProposals.$inferSelect;





export const nexusActionRequests = pgTable("nexus_action_requests", {
  id: serial("id").primaryKey(),
  actionToken: varchar("action_token", { length: 255 }).notNull().unique(),
  actionType: varchar("action_type", { length: 64 }).notNull(),
  targetResource: varchar("target_resource", { length: 256 }),
  canonicalOrgId: varchar("canonical_org_id", { length: 128 }),
  actorIdentityId: integer("actor_identity_id").notNull(),
  requiredCapability: varchar("required_capability", { length: 64 }).notNull(),
  payload: jsonb("payload").default({}),
  status: varchar("status", { length: 32 }).default("PENDING").notNull(),
  result: varchar("result", { length: 256 }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type NexusActionRequest = typeof nexusActionRequests.$inferSelect;
export type NewNexusActionRequest = typeof nexusActionRequests.$inferInsert;

export const nexusAuditEvents = pgTable("nexus_audit_events", {
  id: serial("id").primaryKey(),
  actorIdentityId: integer("actor_identity_id").notNull(),
  canonicalOrgId: varchar("canonical_org_id", { length: 128 }).notNull(),
  eventType: varchar("event_type", { length: 64 }).notNull(),
  resourceType: varchar("resource_type", { length: 64 }).notNull(),
  resourceId: varchar("resource_id", { length: 128 }).notNull(),
  action: varchar("action", { length: 64 }).notNull(),
  previousState: jsonb("previous_state"),
  newState: jsonb("new_state"),
  result: varchar("result", { length: 64 }).notNull(),
  correlationId: varchar("correlation_id", { length: 128 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type NexusAuditEvent = typeof nexusAuditEvents.$inferSelect;
export type NewNexusAuditEvent = typeof nexusAuditEvents.$inferInsert;

export const projectCollaborators = pgTable("project_collaborators", {
  projectId: varchar("project_id", { length: 256 }).notNull().references(() => projects.slug, { onDelete: 'cascade' }),
  collaboratorId: integer("collaborator_id").notNull().references(() => nexusCollaborators.id, { onDelete: 'cascade' }),
  /**
   * Rol dentro de ESTE tenant. `null` = hereda el rol global del colaborador.
   * Permite que una persona sea ADMIN en su operación y VIEWER en otra sin
   * duplicar su fila (el email es único global).
   */
  role: varchar("role", { length: 32 }),
  assignedAt: timestamp("assigned_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  pk: primaryKey({ columns: [t.projectId, t.collaboratorId] }),
}));

// ── Nexus Broadcasts & Central Notifications ──────────────────────────────
export const nexusBroadcastTypeEnum = pgEnum("nexus_broadcast_type", [
  "ANNOUNCEMENT",
  "ALERT",
  "UPDATE",
  "URGENT",
]);

export const nexusBroadcastTargetEnum = pgEnum("nexus_broadcast_target", [
  "GLOBAL",
  "USER",
  "ROLE",
]);

export const nexusBroadcasts = pgTable("nexus_broadcasts", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: varchar("title", { length: 256 }).notNull(),
  content: text("content").notNull(),
  type: nexusBroadcastTypeEnum("type").notNull().default("ANNOUNCEMENT"),
  targetType: nexusBroadcastTargetEnum("target_type").notNull().default("GLOBAL"),
  targetUserId: varchar("target_user_id", { length: 256 }),
  targetEmail: varchar("target_email", { length: 255 }),
  targetRole: varchar("target_role", { length: 64 }),
  authorName: varchar("author_name", { length: 128 }).notNull().default("Nexus Ops"),
  authorEmail: varchar("author_email", { length: 255 }),
  authorRole: varchar("author_role", { length: 64 }),
  isActive: boolean("is_active").notNull().default(true),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type NexusBroadcast = typeof nexusBroadcasts.$inferSelect;
export type NewNexusBroadcast = typeof nexusBroadcasts.$inferInsert;

// ── HERMES RUNPOD SERVERLESS & TENANT CREDIT LEDGER ──────────────────────────

/**
 * 💡 ADMIN CONSOLE INTEGRATION NOTE:
 * Future integration required in `admin.pandoras.finance`:
 * Provide a UI for Pandoras Operations to:
 * 1. Adjust `markupPercentage` per tenant (override default 35%).
 * 2. Manually credit/debit tenant balances (`creditBalanceUsd`, `sandboxBalanceUsd`).
 * 3. Audit real GPU costs vs total charges.
 */
export const hermesTenantCredits = pgTable("hermes_tenant_credits", {
  id: varchar("id", { length: 128 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 128 }).notNull().unique(),
  creditBalanceUsd: decimal("credit_balance_usd", { precision: 12, scale: 4 }).notNull().default("0.0000"),
  reservedBalanceUsd: decimal("reserved_balance_usd", { precision: 12, scale: 4 }).notNull().default("0.0000"),
  totalDepositedUsd: decimal("total_deposited_usd", { precision: 12, scale: 4 }).notNull().default("0.0000"),
  totalSpentUsd: decimal("total_spent_usd", { precision: 12, scale: 4 }).notNull().default("0.0000"),
  markupPercentage: integer("markup_percentage").notNull().default(35), // Dynamic markup (default 35%), configurable in admin
  isSandboxEnabled: boolean("is_sandbox_enabled").notNull().default(true),
  sandboxBalanceUsd: decimal("sandbox_balance_usd", { precision: 12, scale: 4 }).notNull().default("0.0000"), // Inicia en $0.00 (Mínimo de recarga: $5.00 USD)
  sandboxReservedBalanceUsd: decimal("sandbox_reserved_balance_usd", { precision: 12, scale: 4 }).notNull().default("0.0000"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  tenantIdx: uniqueIndex("hermes_tenant_credits_tenant_unique").on(t.tenantId),
}));

export const hermesCreditDeposits = pgTable("hermes_credit_deposits", {
  id: varchar("id", { length: 128 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 128 }).notNull(),
  amountUsd: decimal("amount_usd", { precision: 12, scale: 4 }).notNull(),
  isSandbox: boolean("is_sandbox").notNull().default(false),
  chainId: integer("chain_id"),
  tokenAddress: varchar("token_address", { length: 42 }),
  // Unicidad global: un mismo pago on-chain sólo puede acreditarse una vez.
  txHash: varchar("tx_hash", { length: 80 }).notNull(),
  fromAddress: varchar("from_address", { length: 42 }),
  toAddress: varchar("to_address", { length: 42 }),
  blockNumber: varchar("block_number", { length: 32 }),
  creditedBy: varchar("credited_by", { length: 160 }).notNull(),
  note: text("note"),
  // Ciclo de revisión: `pending` reserva el txHash pero NO acredita saldo.
  // Las filas históricas quedan `credited` (default) para no reinterpretar datos.
  status: varchar("status", { length: 24 }).notNull().default("credited"),
  reviewedBy: varchar("reviewed_by", { length: 160 }),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  rejectionReason: text("rejection_reason"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  txUniqueIdx: uniqueIndex("hermes_credit_deposits_tx_unique").on(t.txHash),
  tenantIdx: index("hermes_credit_deposits_tenant_idx").on(t.tenantId),
  createdIdx: index("hermes_credit_deposits_created_idx").on(t.createdAt),
  statusIdx: index("hermes_credit_deposits_status_idx").on(t.status),
}));

/**
 * Notificaciones in-app por tenant (avisos de trial, aprobaciones, avisos de plataforma).
 * Idempotentes por (tenant_id, dedupe_key): el mismo aviso no se duplica.
 */
/**
 * Actividad del Portal por tenant: "quién está dentro".
 * Una fila por tenant con el último acceso (actualizado con throttle).
 */
/**
 * Suscripción mensual del tenant (acceso a los productos instalados).
 * Independiente del saldo de créditos de media.
 */
export const tenantSubscriptions = pgTable("tenant_subscriptions", {
  tenantId: varchar("tenant_id", { length: 128 }).primaryKey(),
  status: varchar("status", { length: 24 }).notNull().default("active"), // active | grace | suspended | canceled
  amountUsd: decimal("amount_usd", { precision: 12, scale: 2 }).notNull().default("0.00"),
  currency: varchar("currency", { length: 8 }).notNull().default("USD"),
  currentPeriodStart: timestamp("current_period_start", { withTimezone: true }),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  graceEndsAt: timestamp("grace_ends_at", { withTimezone: true }),
  lastPaymentTx: varchar("last_payment_tx", { length: 80 }),
  lastPaidAt: timestamp("last_paid_at", { withTimezone: true }),
  lastPaidAmountUsd: decimal("last_paid_amount_usd", { precision: 12, scale: 2 }),
  suspendedAt: timestamp("suspended_at", { withTimezone: true }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  statusIdx: index("tenant_subscriptions_status_idx").on(t.status),
  periodEndIdx: index("tenant_subscriptions_period_end_idx").on(t.currentPeriodEnd),
}));

export const hermesPortalActivity = pgTable("hermes_portal_activity", {
  tenantId: varchar("tenant_id", { length: 128 }).primaryKey(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).defaultNow().notNull(),
  lastActorId: varchar("last_actor_id", { length: 160 }),
  hits: integer("hits").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  lastSeenIdx: index("hermes_portal_activity_last_seen_idx").on(t.lastSeenAt),
}));

export const hermesTenantNotifications = pgTable("hermes_tenant_notifications", {
  id: varchar("id", { length: 128 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 128 }).notNull(),
  kind: varchar("kind", { length: 64 }).notNull(), // TRIAL_REMINDER | APPROVAL | SYSTEM
  severity: varchar("severity", { length: 16 }).notNull().default("info"), // info | warning | critical
  title: varchar("title", { length: 200 }).notNull(),
  body: text("body").notNull(),
  link: varchar("link", { length: 300 }),
  dedupeKey: varchar("dedupe_key", { length: 160 }).notNull(),
  metadataJson: jsonb("metadata_json"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
}, (t) => ({
  tenantDedupeUnique: uniqueIndex("hermes_tenant_notifications_dedupe_idx").on(t.tenantId, t.dedupeKey),
  tenantCreatedIdx: index("hermes_tenant_notifications_tenant_idx").on(t.tenantId, t.createdAt),
}));

/**
 * SMAV Pandora's — diagnóstico de crecimiento y visibilidad por tenant.
 *
 * Un registro por organización (slug). `internalState` guarda el trabajo manual
 * del equipo y NUNCA se devuelve al tenant; el tenant sólo ve intake, solicitudes,
 * envíos y resultados publicados.
 */
export const smavEngagements = pgTable("smav_engagements", {
  id: varchar("id", { length: 64 }).primaryKey(),
  organizationSlug: varchar("organization_slug", { length: 128 }).notNull(),
  status: varchar("status", { length: 32 }).notNull().default("INTAKE_RECEIVED"),
  intake: jsonb("intake").notNull().default({}),
  dataRequests: jsonb("data_requests").notNull().default([]),
  dataSubmissions: jsonb("data_submissions").notNull().default([]),
  results: jsonb("results"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  approvedBy: varchar("approved_by", { length: 200 }),
  messages: jsonb("messages").notNull().default([]),
  internalState: jsonb("internal_state").notNull().default({}),
  activity: jsonb("activity").notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  orgUnique: uniqueIndex("smav_engagements_org_unique").on(t.organizationSlug),
  orgUpdatedIdx: index("smav_engagements_org_updated_idx").on(t.organizationSlug, t.updatedAt),
}));

/**
 * Snapshots semanales de auditoría SEO / AEO / GEO / AIO por organización.
 *
 * Insumo interno para SMAV y operación de visibilidad; nunca se expone crudo al
 * tenant. Una fila por (organización, semana ISO); el cron hace upsert.
 */
export const seoVisibilitySnapshots = pgTable("seo_visibility_snapshots", {
  id: varchar("id", { length: 64 }).primaryKey(),
  organizationSlug: varchar("organization_slug", { length: 128 }).notNull(),
  runKey: varchar("run_key", { length: 32 }).notNull(),
  summary: jsonb("summary").notNull().default({}),
  results: jsonb("results").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  orgRunUnique: uniqueIndex("seo_visibility_snapshots_org_run_unique").on(t.organizationSlug, t.runKey),
  orgCreatedIdx: index("seo_visibility_snapshots_org_created_idx").on(t.organizationSlug, t.createdAt),
}));

/**
 * Registro de mensajes directos por red (ADR-020 §2.4-bis).
 *
 * Meta permite una sola respuesta privada por comentario: el índice único
 * `(network, external_id)` impide que un reintento del webhook envíe dos DMs.
 */
export const socialDmLog = pgTable("social_dm_log", {
  id: varchar("id", { length: 64 }).primaryKey(),
  canonicalOrgId: varchar("canonical_org_id", { length: 255 }).notNull(),
  network: varchar("network", { length: 32 }).notNull(),
  externalId: varchar("external_id", { length: 255 }).notNull(),
  kind: varchar("kind", { length: 32 }).notNull(),
  status: varchar("status", { length: 24 }).notNull(),
  detail: text("detail"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  externalUq: uniqueIndex("social_dm_log_external_uq").on(t.network, t.externalId),
  orgIdx: index("social_dm_log_org_idx").on(t.canonicalOrgId, t.createdAt),
}));

/**
 * Biblioteca de medios por tenant (ADR-020 §2.3-bis).
 *
 * Instagram publica con una **URL https pública**, no con un archivo. Esta tabla
 * es la fuente de esa URL, por organización, tanto para material subido a mano
 * como para lo generado por Hermes.
 */
export const tenantMediaAssets = pgTable("tenant_media_assets", {
  id: varchar("id", { length: 64 }).primaryKey(),
  canonicalOrgId: varchar("canonical_org_id", { length: 255 }).notNull(),
  kind: varchar("kind", { length: 32 }).notNull().default("image"),
  title: varchar("title", { length: 255 }).notNull(),
  url: varchar("url", { length: 1000 }).notNull(),
  mimeType: varchar("mime_type", { length: 100 }),
  sizeBytes: integer("size_bytes"),
  width: integer("width"),
  height: integer("height"),
  source: varchar("source", { length: 32 }).notNull().default("manual"),
  meta: jsonb("meta"),
  createdBy: varchar("created_by", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  orgIdx: index("tenant_media_assets_org_idx").on(t.canonicalOrgId, t.createdAt),
}));

/**
 * Canales de notificación por tenant (ADR-019 · avisos).
 *
 * `target` es el webhook del canal privado del tenant. Vive aquí y no en
 * `tenantRuntimeConfig` porque la config de runtime se devuelve completa en
 * `/api/v1/tenant/:id/manifest`: un webhook ahí quedaría expuesto.
 */
export const tenantNotificationChannels = pgTable("tenant_notification_channels", {
  id: varchar("id", { length: 64 }).primaryKey(),
  canonicalOrgId: varchar("canonical_org_id", { length: 255 }).notNull(),
  kind: varchar("kind", { length: 32 }).notNull().default("approvals"), // approvals | alerts
  channel: varchar("channel", { length: 32 }).notNull(), // discord_webhook
  target: varchar("target", { length: 600 }).notNull(),
  enabled: boolean("enabled").notNull().default(true),
  createdBy: varchar("created_by", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  orgKindChannelUq: uniqueIndex("tenant_notification_channels_uq").on(t.canonicalOrgId, t.kind, t.channel),
  orgEnabledIdx: index("tenant_notification_channels_org_idx").on(t.canonicalOrgId, t.enabled),
}));

export const hermesComputeUsageEvents = pgTable("hermes_compute_usage_events", {
  id: varchar("id", { length: 128 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 128 }).notNull(),
  requestId: varchar("request_id", { length: 128 }),
  capability: varchar("capability", { length: 128 }).notNull(),
  provider: varchar("provider", { length: 64 }).notNull().default("runpod"),
  endpointId: varchar("endpoint_id", { length: 128 }),
  executionSeconds: decimal("execution_seconds", { precision: 8, scale: 3 }).default("0.000"),
  rawCostUsd: decimal("raw_cost_usd", { precision: 10, scale: 5 }).notNull().default("0.00000"),
  markupCostUsd: decimal("markup_cost_usd", { precision: 10, scale: 5 }).notNull().default("0.00000"),
  totalChargedUsd: decimal("total_charged_usd", { precision: 10, scale: 5 }).notNull().default("0.00000"),
  currency: varchar("currency", { length: 16 }).default("USD"),
  status: varchar("status", { length: 32 }).default("SETTLED"), // 'RESERVED', 'SETTLED', 'REFUNDED', 'FAILED'
  isSandbox: boolean("is_sandbox").notNull().default(false), // Explicitly tags sandbox media tests
  metadataJson: jsonb("metadata_json"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  tenantIdx: index("hermes_compute_events_tenant_idx").on(t.tenantId),
  requestIdx: index("hermes_compute_events_req_idx").on(t.requestId),
}));

export const hermesRunpodEndpoints = pgTable("hermes_runpod_endpoints", {
  id: varchar("id", { length: 128 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 128 }), // Nullable: null = shared pool, set = dedicated tenant pod
  endpointId: varchar("endpoint_id", { length: 128 }).notNull(),
  endpointName: varchar("endpoint_name", { length: 128 }).notNull(),
  modelType: varchar("model_type", { length: 64 }).notNull(), // 'flux', 'sdxl', 'comfyui', 'whisper', etc.
  gpuType: varchar("gpu_type", { length: 64 }).default("NVIDIA RTX A4000"),
  perSecondCostUsd: decimal("per_second_cost_usd", { precision: 10, scale: 6 }).default("0.000350"),
  status: varchar("status", { length: 32 }).default("ACTIVE"), // 'ACTIVE', 'PAUSED', 'PROVISIONING', 'TERMINATED'
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  endpointIdIdx: uniqueIndex("hermes_runpod_endpoints_ep_unique").on(t.endpointId),
  tenantIdx: index("hermes_runpod_endpoints_tenant_idx").on(t.tenantId),
}));

// ============================================================================
// 🏛️ HERMES GOVERNED TRIAL TENANT ECONOMY & TIMELINE (GATES 1 & 8)
// ============================================================================

export const hermesTrialCredits = pgTable("hermes_trial_credits", {
  id: varchar("id", { length: 128 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 128 }).notNull().unique(),
  creditType: varchar("credit_type", { length: 32 }).default("MEDIA").notNull(),
  grantedCredits: integer("granted_credits").default(0).notNull(),
  reservedCredits: integer("reserved_credits").default(0).notNull(),
  consumedCredits: integer("consumed_credits").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  tenantIdx: uniqueIndex("hermes_trial_credits_tenant_unique").on(t.tenantId),
}));

export const hermesTrialEvents = pgTable("hermes_trial_events", {
  id: varchar("id", { length: 128 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 128 }).notNull(),
  eventType: varchar("event_type", { length: 64 }).notNull(),
  actorId: varchar("actor_id", { length: 128 }),
  metadataJson: jsonb("metadata_json"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  tenantEventIdx: index("hermes_trial_events_tenant_event_idx").on(t.tenantId, t.eventType),
  createdAtIdx: index("hermes_trial_events_created_at_idx").on(t.createdAt),
}));

export const hermesCognitiveProfiles = pgTable("hermes_cognitive_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().unique(),
  transactionalScore: integer("transactional_score").notNull().default(0),
  educationalScore: integer("educational_score").notNull().default(0),
  persona: varchar("persona", { length: 50 }).notNull().default("UNKNOWN"),
  behavioralTraits: jsonb("behavioral_traits").$type<string[]>(),
  optimalApproach: text("optimal_approach"),
  lastInteractionAt: timestamp("last_interaction_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// 34. HERMES COGNITIVE HUB & ENGINEERING HARNESS
// ============================================================================

export const hermesAgentSkills = pgTable("hermes_agent_skills", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  capabilityName: varchar("capability_name", { length: 255 }).notNull(),
  description: text("description"),
  payload: jsonb("payload"),
  ipfsCid: varchar("ipfs_cid", { length: 255 }),
  ipfsUri: varchar("ipfs_uri", { length: 512 }),
  authorAgentId: varchar("author_agent_id", { length: 255 }).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => {
  return {
    capabilityNameIdx: index("hermes_agent_skills_capability_idx").on(t.capabilityName),
    authorIdx: index("hermes_agent_skills_author_idx").on(t.authorAgentId),
  };
});

export const hermesAgentPrompts = pgTable("hermes_agent_prompts", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  promptName: varchar("prompt_name", { length: 255 }).notNull(),
  content: text("content"),
  ipfsCid: varchar("ipfs_cid", { length: 255 }),
  ipfsUri: varchar("ipfs_uri", { length: 512 }),
  authorAgentId: varchar("author_agent_id", { length: 255 }).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (t) => {
  return {
    promptNameIdx: index("hermes_agent_prompts_name_idx").on(t.promptName),
    authorIdx: index("hermes_agent_prompts_author_idx").on(t.authorAgentId),
  };
});

export const hermesAgents = pgTable("hermes_agents", {
  id: serial("id").primaryKey(),
  agentId: varchar("agent_id", { length: 255 }).notNull().unique(), // e.g., 'dev-alex', 'sofia-v2'
  name: varchar("name", { length: 255 }).notNull(),
  hmacSecretHash: text("hmac_secret_hash").notNull(), // SHA-256 hash for identity confirmation
  hmacSecretEncrypted: text("hmac_secret_encrypted"), // AES-256-GCM encrypted — used for bilateral HMAC verification
  walletAddress: varchar("wallet_address", { length: 255 }), // for EIP-191 signature validation
  capabilities: jsonb("capabilities").default([]).notNull(), // array of capability strings
  /**
   * Tenant del agente (ADR-021). Sin esto, un agente externo con una capability
   * la tenía en TODOS los tenants: `hasCapabilityAsync` para agentes dinámicos no
   * mira el tenant. Nullable por compatibilidad con agentes históricos.
   */
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }),
  /** Caducidad del agente (90 días por defecto). NULL = sin caducidad (legacy). */
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * DB-backed nonce store for A2A replay protection.
 * Replaces in-memory Map to survive across serverless cold starts and multi-instance deployments.
 */
export const a2aNonces = pgTable("a2a_nonces", {
  nonce: text("nonce").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * 📢 Tenant Social Distribution Channels & Secret Vault
 *
 * Stores external distribution channels configured by tenants (Telegram, X, Newsletter, etc.)
 *
 * SECURITY INVARIANTS:
 * 1. `tenantId` ALWAYS stores the authenticated `canonicalOrgId`. It is NEVER accepted as an authority from client request bodies.
 * 2. Raw credentials, tokens, or API secrets are NEVER stored in plaintext. They are encrypted as an `EncryptedKnowledgeArtifact`
 *    via Pandora's AES-256-GCM KnowledgeEnvelopeVault adapter, binding `canonicalOrgId` into the AAD.
 * 3. Deletion triggers logical revocation (`status = 'REVOKED'`) and cryptographic destruction (`encryptedPayload = null`).
 * 4. `supportedCapabilities` declares what content types this channel can publish (e.g. ['text', 'image', 'video']),
 *    independent of `status` ('CONNECTED' | 'REVOKED' | 'ERROR' | 'CONNECTING').
 */
export const tenantSocialIntegrations = pgTable("tenant_social_integrations", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  tenantId: varchar("tenant_id", { length: 128 }).notNull(), // Canonical organization UUID (never client authority)
  channel: varchar("channel", { length: 32 }).notNull(), // 'telegram' | 'x' | 'newsletter'
  accountName: varchar("account_name", { length: 255 }).notNull(), // e.g. "S'Narai Official Channel"
  accountHandle: varchar("account_handle", { length: 255 }).notNull(), // e.g. "@snarai_official"
  status: varchar("status", { length: 32 }).default("CONNECTED").notNull(), // 'CONNECTED' | 'REVOKED' | 'ERROR' | 'CONNECTING'
  supportedCapabilities: jsonb("supported_capabilities").default([]).notNull(), // string[]: ['text', 'image', 'video']
  encryptedPayload: jsonb("encrypted_payload"), // EncryptedKnowledgeArtifact | null (shredded on revocation)
  credentialFingerprint: varchar("credential_fingerprint", { length: 64 }), // Safe truncated SHA-256 for audit
  metadata: jsonb("metadata").default({}), // Non-sensitive provider metadata (chatId, etc.)
  lastVerifiedAt: timestamp("last_verified_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  revokedBy: varchar("revoked_by", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  return {
    tenantChannelIdx: index("tenant_social_integrations_tenant_channel_idx").on(t.tenantId, t.channel),
    tenantStatusIdx: index("tenant_social_integrations_tenant_status_idx").on(t.tenantId, t.status),
  };
});

export type TenantSocialIntegration = typeof tenantSocialIntegrations.$inferSelect;
export type NewTenantSocialIntegration = typeof tenantSocialIntegrations.$inferInsert;

/**
 * 📦 Distribution Jobs (Fase 3)
 *
 * Authoritative, transactional record of distribution intentions.
 * Enforces durable, database-backed idempotency per tenant.
 */
export const distributionJobs = pgTable("distribution_jobs", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  tenantId: varchar("tenant_id", { length: 128 }).notNull(), // Canonical organization UUID (never client authority)
  campaignId: varchar("campaign_id", { length: 128 }).notNull(),
  pieceId: varchar("piece_id", { length: 128 }).notNull(),
  channel: varchar("channel", { length: 32 }).notNull(), // 'telegram' | 'x' | 'newsletter'
  integrationId: varchar("integration_id", { length: 36 }),
  idempotencyKey: varchar("idempotency_key", { length: 255 }).notNull(),
  status: varchar("status", { length: 32 }).default("PENDING").notNull(), // 'PENDING' | 'DISPATCHING' | 'ACKNOWLEDGED' | 'PUBLISHING' | 'PUBLISHED' | 'FAILED' | 'UNKNOWN' | 'RECONCILIATION'
  payload: jsonb("payload").notNull(), // PublicationPayload
  primaryProvider: varchar("primary_provider", { length: 32 }).default("SOFIA").notNull(),
  activeAttemptId: varchar("active_attempt_id", { length: 36 }),
  activeProvider: varchar("active_provider", { length: 32 }), // 'SOFIA' | 'DIRECT'
  receipt: jsonb("receipt"), // PublicationReceipt
  reconciliationNotes: text("reconciliation_notes"),
  reconciliationAttempts: integer("reconciliation_attempts").default(0).notNull(),
  lastReconciledAt: timestamp("last_reconciled_at", { withTimezone: true }),
  nextReconciliationAt: timestamp("next_reconciliation_at", { withTimezone: true }),
  reconciliationLockUntil: timestamp("reconciliation_lock_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type DistributionJob = typeof distributionJobs.$inferSelect;
export type NewDistributionJob = typeof distributionJobs.$inferInsert;

/**
 * 🎯 Distribution Execution Attempts (Fase 3)
 *
 * Forensic record of every discrete execution attempt (Sofia vs Direct).
 * Tracks ownership leases, acknowledgments, and outcomes.
 */
export const distributionExecutionAttempts = pgTable("distribution_execution_attempts", {
  id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  jobId: varchar("job_id", { length: 36 }).notNull().references(() => distributionJobs.id, { onDelete: 'cascade' }),
  tenantId: varchar("tenant_id", { length: 128 }).notNull(), // Canonical organization UUID
  attemptNumber: integer("attempt_number").notNull(),
  provider: varchar("provider", { length: 32 }).notNull(), // 'SOFIA' | 'DIRECT'
  executionId: varchar("execution_id", { length: 255 }), // Handshake ID (e.g. from Sofia ACK)
  status: varchar("status", { length: 32 }).default("DISPATCHING").notNull(), // 'DISPATCHING' | 'ACKNOWLEDGED' | 'PUBLISHING' | 'PUBLISHED' | 'FAILED' | 'UNKNOWN' | 'BLOCKED'
  leaseExpiresAt: timestamp("lease_expires_at", { withTimezone: true }),
  receipt: jsonb("receipt"), // PublicationReceipt
  errorCode: varchar("error_code", { length: 64 }),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type DistributionExecutionAttempt = typeof distributionExecutionAttempts.$inferSelect;
export type NewDistributionExecutionAttempt = typeof distributionExecutionAttempts.$inferInsert;




/**
 * 🔗 Nexus Deep Links
 *
 * Secure, opaque, single-use resolution deep links for Telegram -> TMA.
 */
export const nexusDeepLinks = pgTable('nexus_deep_links', {
  id: varchar('id', { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
  referenceHash: varchar('reference_hash', { length: 64 }).notNull().unique(), // sha256 of the random reference string
  canonicalOrgId: varchar('canonical_org_id', { length: 128 }).notNull(),
  targetType: varchar('target_type', { length: 64 }).notNull(), // 'action_request', 'hitl_intervention', etc.
  targetId: varchar('target_id', { length: 128 }).notNull(),
  createdBy: varchar('created_by', { length: 128 }).notNull(), // usually 'system' or 'hermes'
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  consumedAt: timestamp('consumed_at', { withTimezone: true }),
  consumedByIdentityId: varchar('consumed_by_identity_id', { length: 128 }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export type NexusDeepLink = typeof nexusDeepLinks.$inferSelect;
export type NewNexusDeepLink = typeof nexusDeepLinks.$inferInsert;

/**
 * 📋 Collaborator Work Queue (Tasks)
 */
export const nexusTasks = pgTable('nexus_tasks', {
  id: uuid('id').defaultRandom().primaryKey(),
  canonicalOrgId: varchar('canonical_org_id', { length: 256 }).notNull(),
  title: text('title').notNull(),
  description: text('description'),
  status: varchar('status', { length: 50 }).notNull().default('OPEN'),
  priority: varchar('priority', { length: 20 }).notNull().default('NORMAL'),
  visibility: varchar('visibility', { length: 20 }).notNull().default('TEAM_VISIBLE'),
  /** Área de trabajo: GENERAL | MARKETING | SALES | PRODUCT | OPS | FINANCE. */
  category: varchar('category', { length: 32 }).notNull().default('GENERAL'),
  assigneeCollaboratorId: integer('assignee_collaborator_id').references(() => nexusCollaborators.id, { onDelete: 'set null' }),
  createdBy: integer('created_by').notNull().references(() => nexusCollaborators.id),
  dueDate: timestamp('due_date', { withTimezone: true }),
  claimedAt: timestamp('claimed_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  sourceRef: text('source_ref'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  return {
    orgStatusIdx: index('idx_nexus_tasks_org_status').on(t.canonicalOrgId, t.status),
    assigneeIdx: index('idx_nexus_tasks_assignee').on(t.assigneeCollaboratorId, t.status),
    orgCategoryIdx: index('idx_nexus_tasks_org_category').on(t.canonicalOrgId, t.category, t.status),
    sourceRefIdx: index('idx_nexus_tasks_source_ref').on(t.sourceRef),
  };
});

export type NexusTask = typeof nexusTasks.$inferSelect;
export type NewNexusTask = typeof nexusTasks.$inferInsert;

/**
 * Registro de Activos IP (Operations Hub · OPS REGISTER).
 *
 * Tenant-scoped por `canonical_org_id` (nunca por input del cliente). El estado y el
 * riesgo son `varchar` a propósito: evita ENUMs globales difíciles de revertir.
 * El borrado es lógico (`archived_at`); no hay DELETE desde la UI.
 */
export const nexusIpAssets = pgTable('nexus_ip_assets', {
  id: uuid('id').defaultRandom().primaryKey(),
  canonicalOrgId: varchar('canonical_org_id', { length: 256 }).notNull(),
  name: text('name').notNull(),
  category: varchar('category', { length: 64 }).notNull().default('Marca Denominativa'),
  classes: varchar('classes', { length: 128 }),
  jurisdiction: varchar('jurisdiction', { length: 64 }).default('IMPI (México)'),
  status: varchar('status', { length: 24 }).notNull().default('PLANNED'),
  priority: varchar('priority', { length: 16 }).default('MEDIUM'),
  risk: varchar('risk', { length: 16 }).default('LOW'),
  riskNotes: text('risk_notes'),
  registryRef: varchar('registry_ref', { length: 128 }),
  filedAt: timestamp('filed_at', { withTimezone: true }),
  grantedAt: timestamp('granted_at', { withTimezone: true }),
  nextAction: text('next_action'),
  nextActionAt: timestamp('next_action_at', { withTimezone: true }),
  ownerCollaboratorId: integer('owner_collaborator_id').references(() => nexusCollaborators.id, {
    onDelete: 'set null',
  }),
  createdBy: integer('created_by').references(() => nexusCollaborators.id, { onDelete: 'set null' }),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
  archivedAt: timestamp('archived_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  return {
    orgStatusIdx: index('idx_nexus_ip_assets_org_status').on(t.canonicalOrgId, t.status),
    orgCategoryIdx: index('idx_nexus_ip_assets_org_category').on(t.canonicalOrgId, t.category),
    orgArchivedIdx: index('idx_nexus_ip_assets_org_archived').on(t.canonicalOrgId, t.archivedAt),
  };
});

export type NexusIpAsset = typeof nexusIpAssets.$inferSelect;
export type NewNexusIpAsset = typeof nexusIpAssets.$inferInsert;

export const nexusTaskComments = pgTable('nexus_task_comments', {
  id: uuid('id').defaultRandom().primaryKey(),
  taskId: uuid('task_id').notNull().references(() => nexusTasks.id, { onDelete: 'cascade' }),
  canonicalOrgId: varchar('canonical_org_id', { length: 256 }).notNull(),
  author: varchar('author', { length: 256 }).notNull(),
  comment: text('comment').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  return {
    taskIdx: index('idx_nexus_task_comments_task_id').on(t.taskId),
  };
});

export type NexusTaskComment = typeof nexusTaskComments.$inferSelect;
export type NewNexusTaskComment = typeof nexusTaskComments.$inferInsert;

export const nexusPresence = pgTable('nexus_presence', {
  id: serial('id').primaryKey(),
  collaboratorId: integer('collaborator_id')
    .notNull()
    .unique()
    .references(() => nexusCollaborators.id),
  status: varchar('status', { length: 50 }).default('OFFLINE').notNull(),
  context: varchar('context', { length: 255 }),
  preferredChannel: varchar('preferred_channel', { length: 50 }).default('NEXUS_CHAT').notNull(),
  lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export type NexusPresence = typeof nexusPresence.$inferSelect;
export type NewNexusPresence = typeof nexusPresence.$inferInsert;

export const nexusDirectMessages = pgTable('nexus_direct_messages', {
  id: uuid('id').defaultRandom().primaryKey(),
  canonicalOrgId: varchar('canonical_org_id', { length: 256 }).notNull().default('pandoras'),
  senderEmail: varchar('sender_email', { length: 255 }).notNull(),
  senderName: varchar('sender_name', { length: 128 }).notNull().default('Operador'),
  receiverEmail: varchar('receiver_email', { length: 255 }).notNull(),
  receiverName: varchar('receiver_name', { length: 128 }),
  content: text('content').notNull(),
  readAt: timestamp('read_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  return {
    orgIdx: index('idx_nexus_dm_org').on(t.canonicalOrgId),
    senderIdx: index('idx_nexus_dm_sender').on(t.senderEmail),
    receiverIdx: index('idx_nexus_dm_receiver').on(t.receiverEmail),
    createdIdx: index('idx_nexus_dm_created').on(t.createdAt),
  };
});

export type NexusDirectMessage = typeof nexusDirectMessages.$inferSelect;
export type NewNexusDirectMessage = typeof nexusDirectMessages.$inferInsert;

/**
 * 🚀 Campaign Proposals
 */
export const nexusCampaignProposals = pgTable('nexus_campaign_proposals', {
  id: uuid('id').defaultRandom().primaryKey(),
  canonicalOrgId: varchar('canonical_org_id', { length: 256 }).notNull(),
  externalCampaignId: varchar('external_campaign_id', { length: 256 }),
  name: text('name').notNull(),
  objective: varchar('objective', { length: 100 }).notNull(),
  piecesCount: integer('pieces_count').notNull().default(0),
  channels: text('channels').array().notNull().default(sql`'{}'::text[]`),
  blastRadius: integer('blast_radius'),
  proposalPayload: jsonb('proposal_payload'),
  status: varchar('status', { length: 50 }).notNull().default('PROPOSED'),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  proposedBy: varchar('proposed_by', { length: 256 }),
  approvedBy: integer('approved_by').references(() => nexusCollaborators.id),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  rejectedBy: integer('rejected_by').references(() => nexusCollaborators.id),
  rejectedAt: timestamp('rejected_at', { withTimezone: true }),
  idempotencyKey: varchar('idempotency_key', { length: 256 }).unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  return {
    orgStatusIdx: index('idx_campaign_proposals_org_status').on(t.canonicalOrgId, t.status),
  };
});

export type NexusCampaignProposal = typeof nexusCampaignProposals.$inferSelect;
export type NewNexusCampaignProposal = typeof nexusCampaignProposals.$inferInsert;

// =========================================================
// PRIVATE PAYMENTS BOUNDED CONTEXT (SUPERADMIN TERMINAL)
// Non-custodial, destination-controlled, zero tenant crossover
// =========================================================

export const privatePaymentLinks = pgTable("private_payment_links", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: varchar("title", { length: 255 }).notNull(),
  description: text("description"),
  amount: decimal("amount", { precision: 18, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 10 }).default("USD").notNull(),
  destinationWallet: varchar("destination_wallet", { length: 42 }).notNull(),
  networkChainId: integer("network_chain_id").default(8453).notNull(), // Default to Base
  settlementToken: varchar("settlement_token", { length: 42 }), // Custom token address or null for USDC
  status: varchar("status", { length: 30 }).default("active").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  metadata: jsonb("metadata").default({}).notNull(),
}, (t) => ({
  statusIdx: index("private_payment_links_status_idx").on(t.status),
  createdIdx: index("private_payment_links_created_idx").on(t.createdAt),
}));

export type PrivatePaymentLink = typeof privatePaymentLinks.$inferSelect;
export type NewPrivatePaymentLink = typeof privatePaymentLinks.$inferInsert;

// =========================================================
// HERMES EXECUTION CHECKPOINTS (HARC-01 — Hito 1)
// Persistent durable state for the Hermes Agent Runtime.
// Replaces the in-memory Map() in DefaultExecutionRuntime.
// Enables Zero-Trust Resume after human/governance decisions.
// =========================================================

export const hermesCheckpointStatusEnum = pgEnum("hermes_checkpoint_status", [
  "PENDING_APPROVAL",
  "RESUMED",
  "CANCELLED",
  "EXPIRED",
]);

export const hermesExecutionCheckpoints = pgTable("hermes_execution_checkpoints", {
  id: uuid("id").defaultRandom().primaryKey(),

  /**
   * Tenant isolation — maps to the project slug / organization id.
   */
  organizationId: varchar("organization_id", { length: 256 }).notNull(),

  /**
   * Logical session identifier (ties together a multi-step Hermes conversation).
   */
  sessionId: varchar("session_id", { length: 256 }).notNull(),

  /**
   * The actor who triggered the execution (wallet address or internal agent id).
   */
  actorId: varchar("actor_id", { length: 256 }).notNull(),

  /**
   * Current workflow stage key at the moment of suspension.
   */
  currentStageId: varchar("current_stage_id", { length: 256 }).notNull(),

  /**
   * Full serialized state snapshot (payload + accumulated context + runtime memory).
   * Stored as JSONB for querying specific keys if needed.
   */
  statePayload: jsonb("state_payload").notNull(),

  /**
   * Optional link to the OperationalIntent that caused this suspension
   * (governance / HITL approval gate). Null for technical-pause checkpoints.
   */
  operationalIntentId: varchar("operational_intent_id", { length: 255 })
    .references(() => operationalIntents.id, { onDelete: "set null" }),

  /**
   * Status lifecycle: PENDING_APPROVAL → RESUMED | CANCELLED | EXPIRED
   */
  status: hermesCheckpointStatusEnum("status").default("PENDING_APPROVAL").notNull(),

  /**
   * SHA-256 hex digest of JSON.stringify(statePayload).
   * Re-verified at resume time (Zero-Trust Invariant 2).
   * Optionally anchored to sovereign IPFS node (rpc.ipfs.pandoras.finance).
   */
  stateIntegrityHash: varchar("state_integrity_hash", { length: 64 }).notNull(),

  /**
   * Optional IPFS CID if the checkpoint was anchored to the sovereign node.
   * Present only for governance-level checkpoints that require audit trail.
   */
  ipfsCid: varchar("ipfs_cid", { length: 128 }),

  /**
   * TTL for the checkpoint. After this date, the resume path is rejected (EXPIRED).
   */
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),

  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  resumedAt: timestamp("resumed_at", { withTimezone: true }),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
}, (t) => ({
  orgSessionIdx: index("hermes_checkpoints_org_sess_idx").on(t.organizationId, t.sessionId),
  orgStatusIdx:  index("hermes_checkpoints_org_status_idx").on(t.organizationId, t.status),
  intentIdx:     index("hermes_checkpoints_intent_idx").on(t.operationalIntentId),
  expiryIdx:     index("hermes_checkpoints_expiry_idx").on(t.expiresAt, t.status),
}));


export type HermesExecutionCheckpoint    = typeof hermesExecutionCheckpoints.$inferSelect;
export type NewHermesExecutionCheckpoint = typeof hermesExecutionCheckpoints.$inferInsert;

// ============================================================
// NFT LAB — TENANT COLLECTIONS & ISSUANCES (Phase 1)
// Phase 0 Architecture Audit: reuses outboxEvents for events,
// hermesCapabilityGrants for policy, operationalIntents for
// governance. Only these two tables are truly new.
// ============================================================

export const nftCollectionStatusEnum = pgEnum('nft_collection_status', [
  'DRAFT',
  'GOVERNANCE_PENDING',
  'DEPLOYED',
  'PAUSED',
  'RETIRED',
]);

export const nftPurposeEnum = pgEnum('nft_purpose', [
  'ACCESS',
  'IDENTITY',
  'MEMBERSHIP',
  'REWARD',
  'REPUTATION',
  'COLLECTIBLE',
  'EXPERIENCE',
  'GOVERNANCE',
]);

export const nftStandardEnum = pgEnum('nft_standard', [
  'ERC-721',
  'ERC-1155',
  'SBT',
]);

/**
 * Tenant-owned NFT collections.
 * One row per collection definition; each tenant is scoped by organizationId.
 * contractAddress is only populated after governance approval + deployment.
 */
export const tenantNftCollections = pgTable('tenant_nft_collections', {
  id: uuid('id').defaultRandom().primaryKey(),

  // ── Tenant Binding (server-authoritative, never from client) ──────────
  projectId: integer('project_id').references(() => projects.id).notNull(),
  organizationId: varchar('organization_id', { length: 255 }).notNull(),

  // ── Identity ──────────────────────────────────────────────────────────
  name: varchar('name', { length: 255 }).notNull(),
  symbol: varchar('symbol', { length: 20 }).notNull(),
  description: text('description'),

  // ── Purpose / Standard / Behavior (Phase 0 taxonomy) ─────────────────
  purpose: nftPurposeEnum('purpose').notNull(),
  standard: nftStandardEnum('standard').notNull().default('ERC-721'),
  transferable: boolean('transferable').notNull().default(true),
  burnable: boolean('burnable').notNull().default(false),
  expirable: boolean('expirable').notNull().default(false),
  revokable: boolean('revokable').notNull().default(false),

  // ── Supply ────────────────────────────────────────────────────────────
  totalSupply: integer('total_supply').notNull().default(0), // 0 = unlimited
  reservedSupply: integer('reserved_supply').default(0),
  royaltyFeeBps: integer('royalty_fee_bps').default(250),   // 2.5%

  // ── Chain ─────────────────────────────────────────────────────────────
  // Backend-determined. Default: Base Mainnet. No UI override without plan gate.
  chainId: integer('chain_id').notNull().default(8453),

  // ── On-chain State (populated post-deploy) ────────────────────────────
  contractAddress: varchar('contract_address', { length: 42 }),
  deployTxHash: varchar('deploy_tx_hash', { length: 66 }),
  deployedAt: timestamp('deployed_at', { withTimezone: true }),

  // ── Metadata (IPFS) ───────────────────────────────────────────────────
  imageIpfsCid: varchar('image_ipfs_cid', { length: 255 }),
  metadataIpfsCid: varchar('metadata_ipfs_cid', { length: 255 }),

  // ── Purpose-specific Config (JSONB — collection params only) ──────────
  // NOT for integrations/events/webhooks (those live in bindings/outbox).
  // e.g.: { expiresInDays: 365, accessLevel: 'VIP', redeemableFor: 'discount_10pct' }
  config: jsonb('config').default({}),

  // ── Lifecycle / Governance ────────────────────────────────────────────
  status: nftCollectionStatusEnum('status').notNull().default('DRAFT'),
  governanceIntentId: varchar('governance_intent_id', { length: 255 }),

  // ── Audit ─────────────────────────────────────────────────────────────
  createdBy: varchar('created_by', { length: 255 }), // canonical wallet of creator
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  orgIdx: index('tenant_nft_collections_org_idx').on(t.organizationId),
  statusIdx: index('tenant_nft_collections_status_idx').on(t.status),
  projectStatusIdx: index('tenant_nft_collections_project_status_idx').on(t.projectId, t.status),
}));

export type TenantNftCollection    = typeof tenantNftCollections.$inferSelect;
export type NewTenantNftCollection = typeof tenantNftCollections.$inferInsert;

// ── Issuance Status ───────────────────────────────────────────────────────

export const nftIssuanceStatusEnum = pgEnum('nft_issuance_status', [
  'pending_mint',
  'minted',
  'mint_failed',
  'expired',
  'revoked',
]);

/**
 * Individual token mint records — one row per NFT issued to a recipient.
 * Governance intent is required for high-risk collections;
 * auto-issued within policy for approved collections.
 */
export const tenantNftIssuances = pgTable('tenant_nft_issuances', {
  id: uuid('id').defaultRandom().primaryKey(),

  // ── Collection Binding ────────────────────────────────────────────────
  collectionId: uuid('collection_id').references(() => tenantNftCollections.id).notNull(),
  projectId: integer('project_id').references(() => projects.id).notNull(),

  // ── Recipient ─────────────────────────────────────────────────────────
  recipientWallet: varchar('recipient_wallet', { length: 42 }).notNull(),
  // Optional link to CRM lead (for correlation — NOT authorization)
  recipientLeadId: uuid('recipient_lead_id').references(() => marketingLeads.id),

  // ── On-chain State ────────────────────────────────────────────────────
  tokenId: varchar('token_id', { length: 255 }),
  mintTxHash: varchar('mint_tx_hash', { length: 66 }),
  mintedAt: timestamp('minted_at', { withTimezone: true }),

  // ── Expiration / Revocation ───────────────────────────────────────────
  expiresAt: timestamp('expires_at', { withTimezone: true }), // for ACCESS purpose
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  revokedBy: varchar('revoked_by', { length: 255 }),          // canonical actor id

  // ── Governance (when required by policy) ──────────────────────────────
  governanceIntentId: varchar('governance_intent_id', { length: 255 }),

  // ── Status + Metadata ─────────────────────────────────────────────────
  status: nftIssuanceStatusEnum('status').notNull().default('pending_mint'),
  metadata: jsonb('metadata').default({}), // correlation data, not auth

  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  collectionIdx: index('tenant_nft_issuances_collection_idx').on(t.collectionId),
  recipientIdx: index('tenant_nft_issuances_recipient_idx').on(t.recipientWallet),
  projectStatusIdx: index('tenant_nft_issuances_project_status_idx').on(t.projectId, t.status),
  leadIdx: index('tenant_nft_issuances_lead_idx').on(t.recipientLeadId),
}));

export type TenantNftIssuance    = typeof tenantNftIssuances.$inferSelect;
export type NewTenantNftIssuance = typeof tenantNftIssuances.$inferInsert;

// ── NEXUS OPERATIONS ENGINES (Approvals & Incidents) ─────────────────────────

export const nexusApprovalStatusEnum = pgEnum("nexus_approval_status", [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "EXPIRED",
  "REVOKED"
]);

export const nexusApprovals = pgTable("nexus_approvals", {
  id: varchar("id", { length: 64 }).primaryKey(), // APP-1042
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).notNull(),
  /** internal | tenant | deal — separa operación interna de la del tenant. */
  scope: varchar("scope", { length: 16 }).notNull().default("internal"),
  actionToken: varchar("action_token", { length: 512 }).notNull().unique(),
  
  proposerId: integer("proposer_id").references(() => nexusCollaborators.id, { onDelete: 'set null' }),
  proposerName: varchar("proposer_name", { length: 256 }).notNull(),
  
  what: text("what").notNull(),
  why: text("why").notNull(),
  
  resourceScope: varchar("resource_scope", { length: 256 }).notNull(),
  capabilityRequired: varchar("capability_required", { length: 128 }).notNull(),
  riskLevel: varchar("risk_level", { length: 32 }).default("LOW").notNull(),
  
  status: nexusApprovalStatusEnum("status").default("PENDING").notNull(),
  nextAction: varchar("next_action", { length: 256 }),
  
  resolvedBy: integer("resolved_by").references(() => nexusCollaborators.id, { onDelete: 'set null' }),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const nexusIncidents = pgTable("nexus_incidents", {
  id: varchar("id", { length: 64 }).primaryKey(), // INC-9942
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  source: varchar("source", { length: 64 }).notNull(), // WEBHOOK, ONCHAIN, IPFS, SYSTEM
  severity: varchar("severity", { length: 64 }).notNull(), // CRITICAL, HIGH, MEDIUM, LOW
  status: varchar("status", { length: 64 }).default("OPEN").notNull(), // OPEN, INVESTIGATING, RESOLVED
  details: text("details").notNull(),
  
  resolvedBy: integer("resolved_by").references(() => nexusCollaborators.id, { onDelete: 'set null' }),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ── HERMES SOVEREIGN CALENDAR & BRIEFINGS ──────────────────────────────────────

export const hermesMeetingPlatformEnum = pgEnum("hermes_meeting_platform", [
  "GOOGLE_MEET",
  "JITSI",
  "ZOOM",
  "TEAMS",
  "OTHER"
]);

export const hermesMeetings = pgTable("hermes_meetings", {
  id: varchar("id", { length: 128 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 256 }).notNull(),
  title: varchar("title", { length: 256 }).notNull(),
  description: text("description"),
  
  platform: hermesMeetingPlatformEnum("platform").default("OTHER").notNull(),
  joinUrl: varchar("join_url", { length: 1024 }),
  
  startTime: timestamp("start_time", { withTimezone: true }).notNull(),
  endTime: timestamp("end_time", { withTimezone: true }).notNull(),
  
  organizerEmail: varchar("organizer_email", { length: 256 }),
  attendees: jsonb("attendees").$type<{ email: string, name?: string, status?: string }[]>(),
  
  status: varchar("status", { length: 64 }).default("SCHEDULED").notNull(), // SCHEDULED, CANCELLED, COMPLETED
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const hermesBriefingPreferences = pgTable("hermes_briefing_preferences", {
  organizationId: varchar("organization_id", { length: 256 }).primaryKey(),
  enabled: boolean("enabled").default(true).notNull(),
  
  channel: varchar("channel", { length: 64 }).default("EMAIL").notNull(), // EMAIL, WHATSAPP, TELEGRAM
  leadTimeMinutes: integer("lead_time_minutes").default(30).notNull(), // Minutes before meeting to send briefing
  
  targetEmails: jsonb("target_emails").$type<string[]>(), // Array of emails if channel is EMAIL
  targetPhones: jsonb("target_phones").$type<string[]>(), // Array of phones if channel is WHATSAPP
  
  includeFacts: boolean("include_facts").default(true).notNull(),
  includeFinancials: boolean("include_financials").default(false).notNull(),
  
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Prospección — jobs de recolección.
 *
 * Módulo reutilizable (Nexus hoy, Hermes Portal / Growth OS después): el job
 * describe QUÉ buscar, DÓNDE y con qué REGLAS. No tiene autoridad propia: se
 * aísla por `canonical_org_id` y opcionalmente se agrupa en un Deal Pod.
 */
export const nexusProspectJobs = pgTable("nexus_prospect_jobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  podId: uuid("pod_id").references(() => nexusDealPods.id, { onDelete: "set null" }),
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).notNull().default("pandoras"),
  label: varchar("label", { length: 255 }).notNull(),
  /** SEARCH (formulario) | TEXT (text-to-scrap) */
  mode: varchar("mode", { length: 16 }).notNull().default("SEARCH"),
  /** Texto original del operador (text-to-scrap) o consulta principal. */
  query: text("query").notNull(),
  /** JobSpec normalizado: doors, sources, targetUrls, keywords, rules. */
  spec: jsonb("spec").$type<Record<string, unknown>>().notNull().default({}),
  status: varchar("status", { length: 16 }).notNull().default("QUEUED"),
  schedule: varchar("schedule", { length: 16 }).notNull().default("MANUAL"),
  maxAgeDays: integer("max_age_days").notNull().default(30),
  minConfidence: integer("min_confidence").notNull().default(50),
  runs: integer("runs").notNull().default(0),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  nextRunAt: timestamp("next_run_at", { withTimezone: true }),
  stats: jsonb("stats").$type<Record<string, unknown>>().notNull().default({}),
  lastError: text("last_error"),
  createdBy: varchar("created_by", { length: 255 }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  return {
    statusIdx: index("idx_prospect_jobs_status").on(t.status),
    orgIdx: index("idx_prospect_jobs_org").on(t.canonicalOrgId),
    podIdx: index("idx_prospect_jobs_pod").on(t.podId),
    nextRunIdx: index("idx_prospect_jobs_next_run").on(t.nextRunAt),
  };
});

/**
 * Prospección — prospectos recolectados.
 *
 * Regla dura: sin `source_url` verificable el prospecto no existe. Un correo
 * sólo se almacena si apareció literalmente en la fuente (no se infiere).
 */
export const nexusProspects = pgTable("nexus_prospects", {
  id: uuid("id").defaultRandom().primaryKey(),
  jobId: uuid("job_id").references(() => nexusProspectJobs.id, { onDelete: "set null" }),
  podId: uuid("pod_id").references(() => nexusDealPods.id, { onDelete: "set null" }),
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).notNull().default("pandoras"),
  company: varchar("company", { length: 255 }),
  personName: varchar("person_name", { length: 255 }),
  role: varchar("role", { length: 255 }),
  email: varchar("email", { length: 320 }),
  /** unverified | verified | bounced */
  emailStatus: varchar("email_status", { length: 16 }).notNull().default("unverified"),
  door: varchar("door", { length: 32 }),
  /**
   * País y estado de la **oficina principal** tal como los publica la fuente
   * (`adv`: `MainAddr`; `formd`: estado del filing). Los usa el copy para elegir
   * idioma; nunca para elegir la región del activo. Nulos = la fuente no lo dice.
   */
  country: varchar("country", { length: 64 }),
  state: varchar("state", { length: 64 }),
  /** press | corporate | sec | search | manual */
  sourceType: varchar("source_type", { length: 16 }).notNull(),
  sourceUrl: text("source_url").notNull(),
  sourceTitle: text("source_title"),
  publisher: varchar("publisher", { length: 255 }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).defaultNow().notNull(),
  confidence: integer("confidence").notNull().default(0),
  /** llm | regex | feed */
  extraction: varchar("extraction", { length: 16 }).notNull().default("regex"),
  /** NEW | APPROVED | REJECTED | CONTACTED */
  status: varchar("status", { length: 16 }).notNull().default("NEW"),
  dedupeKey: varchar("dedupe_key", { length: 64 }).notNull(),
  raw: jsonb("raw").$type<Record<string, unknown>>().notNull().default({}),
  rejectReason: text("reject_reason"),
  linkId: uuid("link_id").references(() => nexusOutreachLinks.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  return {
    orgDedupeUq: uniqueIndex("uq_prospects_org_dedupe").on(t.canonicalOrgId, t.dedupeKey),
    statusIdx: index("idx_prospects_status").on(t.status),
    jobIdx: index("idx_prospects_job").on(t.jobId),
    doorIdx: index("idx_prospects_door").on(t.door),
  };
});


/**
 * Solicitudes de acceso a un Deal Room (categoría **Deal Pod**).
 *
 * Deliberadamente separadas del CRM (`clients`) y de `marketing_leads`: un lead
 * de un pod no debe mezclarse con leads de otros canales. La solicitud es una
 * *propuesta*: no concede acceso ni crea firmante. El acceso lo autoriza el
 * propietario del pod, que recién entonces dispara el magic link.
 */
export const nexusDealAccessRequests = pgTable("nexus_deal_access_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  podId: uuid("pod_id").notNull().references(() => nexusDealPods.id, { onDelete: "cascade" }),
  roomId: uuid("room_id").notNull().references(() => nexusDealRooms.id, { onDelete: "cascade" }),
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).notNull().default("pandoras"),
  email: varchar("email", { length: 255 }).notNull(),
  name: varchar("name", { length: 255 }),
  company: varchar("company", { length: 255 }),
  role: varchar("role", { length: 255 }),
  message: text("message"),
  consent: boolean("consent").notNull().default(false),
  /** PENDING | APPROVED | REJECTED */
  status: varchar("status", { length: 16 }).notNull().default("PENDING"),
  /** landing | room | manual */
  source: varchar("source", { length: 32 }).notNull().default("landing"),
  /** Código de semilla del radar (`/l/<code>`), si vino de una. */
  srcCode: varchar("src_code", { length: 64 }),
  referrer: text("referrer"),
  utm: jsonb("utm").$type<Record<string, string>>().notNull().default({}),
  ipHash: varchar("ip_hash", { length: 64 }),
  userAgent: text("user_agent"),
  decidedBy: varchar("decided_by", { length: 255 }),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  decisionNote: text("decision_note"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  return {
    roomEmailUq: uniqueIndex("uq_access_requests_room_email").on(t.roomId, t.email),
    podStatusIdx: index("idx_access_requests_pod_status").on(t.podId, t.status),
    orgIdx: index("idx_access_requests_org").on(t.canonicalOrgId),
  };
});


/**
 * Contacto dentro de un Deal Pod (canal WhatsApp).
 *
 * NO es una identidad de marketing ni de tenant: es la ficha de la persona en su
 * pod. Sirve para que Hermes la reconozca en el canal maestro y la salude con su
 * contexto, sin mezclarla con otros casos ni con el knowledge de cada tenant.
 */
export const nexusPodContacts = pgTable("nexus_pod_contacts", {
  id: uuid("id").defaultRandom().primaryKey(),
  podId: uuid("pod_id").notNull().references(() => nexusDealPods.id, { onDelete: "cascade" }),
  canonicalOrgId: varchar("canonical_org_id", { length: 256 }).notNull().default("pandoras"),
  phone: varchar("phone", { length: 50 }),
  email: varchar("email", { length: 255 }),
  name: varchar("name", { length: 255 }).notNull(),
  role: varchar("role", { length: 32 }).notNull().default("CLIENT"),
  relationship: varchar("relationship", { length: 160 }),
  context: jsonb("context").$type<Record<string, unknown>>().notNull().default({}),
  welcomeEnabled: boolean("welcome_enabled").notNull().default(false),
  welcomeCooldownHours: integer("welcome_cooldown_hours").notNull().default(168),
  lastWelcomedAt: timestamp("last_welcomed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => {
  return {
    podPhoneUq: uniqueIndex("uq_pod_contacts_pod_phone").on(t.podId, t.phone),
    phoneIdx: index("idx_pod_contacts_phone").on(t.phone),
    orgIdx: index("idx_pod_contacts_org").on(t.canonicalOrgId),
  };
});

export const hermesBriefings = pgTable("hermes_briefings", {
  id: varchar("id", { length: 128 }).primaryKey(),
  organizationId: varchar("organization_id", { length: 256 }).notNull(),
  meetingId: varchar("meeting_id", { length: 128 }).notNull(),
  
  channel: varchar("channel", { length: 64 }).notNull(),
  destination: varchar("destination", { length: 256 }).notNull(),
  
  status: varchar("status", { length: 64 }).default("PENDING").notNull(), // PENDING, SENT, FAILED
  errorReason: text("error_reason"),
  
  sentAt: timestamp("sent_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
