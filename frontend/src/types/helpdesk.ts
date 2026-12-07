export type Role = "CUSTOMER" | "AGENT" | "ADMIN";

export type TicketStatus = "OPEN" | "IN_PROGRESS" | "SOLVED";

export type TicketPriority = "LOW" | "MEDIUM" | "HIGH";

export type DocumentStatus = "UPLOADED" | "INDEXED" | "FAILED";

export type AnswerFormat = "MARKDOWN" | "HTML" | "PLAIN";

export interface TicketMessage {
  id: number;
  senderId: string;
  senderRole: string;
  content: string;
  createdAt: string;
}

export interface Ticket {
  id: number;
  subject: string;
  description: string;
  status: TicketStatus;
  priority: TicketPriority | null;
  category: string | null;
  suggestedReply: string | null;
  customerId: string;
  assignedAgentId: string | null;
  messages: TicketMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface TicketSummary {
  id: number;
  subject: string;
  status: TicketStatus;
  priority: TicketPriority | null;
  category: string | null;
  customerId: string;
  assignedAgentId: string | null;
  hasSuggestedReply: boolean;
  messageCount: number;
  ageHours: number;
  createdAt: string;
  updatedAt: string;
}

export interface TicketPageResponse {
  content: TicketSummary[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
}

export interface TicketOverview {
  total: number;
  open: number;
  inProgress: number;
  solved: number;
  unassigned: number;
  highPriorityBacklog: number;
  staleBacklog: number;
  staleThresholdHours: number;
  resolutionRate: number;
  averageResolutionHours: number | null;
  byStatus: Record<string, number>;
  byPriority: Record<string, number>;
  byCategory: Record<string, number>;
  oldestUnresolved: TicketSummary[];
  generatedAt: string;
}

export interface CustomerTicketSummary {
  customerId: string;
  total: number;
  unresolved: number;
  solved: number;
  byCategory: Record<string, number>;
  firstTicketAt: string | null;
  lastTicketAt: string | null;
  recentTickets: TicketSummary[];
}

export interface TicketSearchParams {
  q?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  category?: string;
  customerId?: string;
  assignedAgentId?: string;
  createdAfter?: string;
  createdBefore?: string;
  page?: number;
  size?: number;
}

export interface CreateTicketRequest {
  subject: string;
  description: string;
  category?: string;
  customerId: string;
}

export interface ReplyTicketRequest {
  senderId: string;
  senderRole: Role;
  content: string;
  markSolved: boolean;
}

export interface UpdateTicketStatusRequest {
  status: TicketStatus;
}

export interface AssignTicketRequest {
  agentId: string;
}

export interface KnowledgeDocument {
  id: number;
  title: string;
  fileName: string;
  contentType: string;
  storageKey: string;
  status: DocumentStatus;
  chunkCount: number | null;
  indexError: string | null;
  indexedAt: string | null;
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface KnowledgeDocumentSummary {
  id: number;
  title: string;
  fileName: string;
  status: DocumentStatus;
  chunkCount: number | null;
  indexError: string | null;
  indexedAt: string | null;
  createdAt: string;
}

export interface KnowledgeBaseStats {
  total: number;
  indexedChunks: number;
  byStatus: Record<string, number>;
  lastIndexedAt: string | null;
  pending: KnowledgeDocumentSummary[];
  failed: KnowledgeDocumentSummary[];
  generatedAt: string;
}

export interface AiChatRequest {
  conversationId?: string | null;
  question: string;
  format?: AnswerFormat;
}

export interface AiChatResponse {
  conversationId: string;
  answer: string;
  format: AnswerFormat;
  generatedAt: string;
}

export interface AiChatMessage {
  id: number;
  conversationId: string;
  role: "USER" | "ASSISTANT";
  content: string;
  ticketId: number | null;
  userId: string | null;
  createdAt: string;
}

export interface TicketAnalysisRequest {
  focus?: string | null;
  format?: AnswerFormat;
}

export interface TicketAnalysisResponse {
  ticketId: number;
  analysis: string;
  format: AnswerFormat;
  generatedAt: string;
}

export interface OperationsBriefingResponse {
  briefing: string;
  format: AnswerFormat;
  staleThresholdHours: number;
  generatedAt: string;
}

export interface SpringErrorBody {
  timestamp?: string;
  path?: string;
  status?: number;
  error?: string;
  message?: string;
  requestId?: string;
  title?: string;
  detail?: string;
  instance?: string;
}
