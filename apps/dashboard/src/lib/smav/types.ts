export type SmavVertical = "hermes" | "growth" | "rwa" | "nonprofit" | "rescue" | "unsure";

export type SmavStatus =
  | "INTAKE_RECEIVED"
  | "APPROVED"
  | "WAITING_DATA"
  | "DATA_RECEIVED"
  | "ANALYZING"
  | "RESULTS_READY"
  | "CLOSED";

export interface SmavSocialHandles {
  instagram: string;
  tiktok: string;
  youtube: string;
  linkedin: string;
}

export interface SmavIntake {
  vertical: SmavVertical;
  brand: string;
  website: string;
  country: string;
  city: string;
  industry: string;
  offer: string;
  idealCustomer: string;
  channels: string[];
  socialHandles: SmavSocialHandles;
  bestContentLinks: string;
  goals: string[];
  monthlyLeads: string;
  adBudget: string;
  timeline: string;
  notes: string;
  contactName: string;
  contactEmail: string;
  source?: "portal" | "internal";
  submittedAt?: string;
}

export interface SmavDataRequest {
  id: string;
  title: string;
  description: string;
  items: string[];
  status: "pending" | "submitted";
  createdAt: string;
  requestedBy?: string;
  submittedAt?: string | null;
}

export interface SmavDataSubmission {
  id: string;
  requestId: string | null;
  response: string;
  note?: string;
  submittedBy?: string;
  createdAt: string;
}

export interface SmavMessage {
  id: string;
  author: "team" | "tenant";
  body: string;
  at: string;
}

export interface SmavResultSection {
  id: string;
  title: string;
  summary?: string;
  bullets?: string[];
}

export interface SmavResults {
  generatedAt: string;
  summary: string;
  sections: SmavResultSection[];
  nextSteps?: string[];
}

export interface SmavActivityItem {
  id: string;
  type: string;
  at: string;
  actor: "tenant" | "team" | "system";
  label: string;
}

export interface SmavInternalState {
  notes?: string;
  manualTasks?: string[];
  parserNotes?: string;
  audienceNotes?: string;
  updatedAt?: string;
}

/** Lo que ve el tenant en su portal (sin internalState). */
export interface SmavTenantState {
  organizationSlug: string;
  status: SmavStatus;
  intake: SmavIntake | null;
  dataRequests: SmavDataRequest[];
  dataSubmissions: SmavDataSubmission[];
  messages: SmavMessage[];
  approvedAt: string | null;
  results: SmavResults | null;
  activity: SmavActivityItem[];
  updatedAt: string;
}

/** Lo que ve el equipo en Nexus (incluye internalState y actor de aprobación). */
export interface SmavAdminEngagement extends SmavTenantState {
  id: string;
  projectTitle: string | null;
  /** Identificador interno del equipo que aprobó; nunca se expone al tenant. */
  approvedBy: string | null;
  internalState: SmavInternalState;
  createdAt: string;
  notify?: { sent: boolean; reason?: string };
}
