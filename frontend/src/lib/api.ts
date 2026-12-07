import { getUserManager, silentRenewUser } from "@/lib/auth";
import type {
  AiChatMessage,
  AiChatRequest,
  AiChatResponse,
  AnswerFormat,
  AssignTicketRequest,
  CreateTicketRequest,
  CustomerTicketSummary,
  DocumentStatus,
  KnowledgeBaseStats,
  KnowledgeDocument,
  OperationsBriefingResponse,
  ReplyTicketRequest,
  SpringErrorBody,
  Ticket,
  TicketAnalysisResponse,
  TicketMessage,
  TicketOverview,
  TicketPageResponse,
  TicketSearchParams,
  TicketStatus,
  TicketSummary,
} from "@/types/helpdesk";

const API_PROXY_BASE = "/api";
const TICKETS = "/ticket-service/api/tickets";
const DOCUMENTS = "/document-service/api/documents";
const AI = "/ai-service/api/ai";

export class ApiError extends Error {
  status: number;
  errorLabel: string;
  path?: string;
  requestId?: string;
  timestamp?: string;

  constructor(
    status: number,
    message: string,
    details?: Partial<SpringErrorBody>
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errorLabel = details?.error || details?.title || httpStatusLabel(status);
    this.path = details?.path || details?.instance;
    this.requestId = details?.requestId;
    this.timestamp = details?.timestamp;
  }
}

function httpStatusLabel(status: number): string {
  switch (status) {
    case 400:
      return "Requête invalide";
    case 401:
      return "Non autorisé";
    case 403:
      return "Accès refusé";
    case 404:
      return "Introuvable";
    case 500:
      return "Erreur interne du serveur";
    case 502:
    case 503:
    case 504:
      return "Service indisponible";
    default:
      return `HTTP ${status}`;
  }
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  const status = response.status;
  let body: SpringErrorBody | null = null;

  try {
    const text = await response.text();
    if (text) {
      body = JSON.parse(text) as SpringErrorBody;
    }
  } catch {
    body = null;
  }

  let fallbackMessage = "Une erreur inattendue est survenue.";
  switch (status) {
    case 400:
      fallbackMessage = "La requête est invalide. Veuillez vérifier votre saisie.";
      break;
    case 401:
      fallbackMessage = "Votre session a expiré. Veuillez vous reconnecter.";
      break;
    case 403:
      fallbackMessage = "Vous n’avez pas la permission d’effectuer cette action.";
      break;
    case 404:
      fallbackMessage = "La ressource demandée est introuvable.";
      break;
    case 500:
      fallbackMessage =
        "Le serveur a rencontré une erreur (ou l’élément demandé n’existe pas).";
      break;
    case 502:
    case 503:
    case 504:
      fallbackMessage =
        "La passerelle API ou le microservice backend est actuellement injoignable.";
      break;
  }

  const detailed = body?.message || body?.detail;
  const message =
    detailed && detailed.trim().length > 0 ? detailed : fallbackMessage;

  return new ApiError(status, message, body ?? undefined);
}

async function getActiveAccessToken(): Promise<string> {
  const manager = getUserManager();
  let user = await manager.getUser();
  if (!user || user.expired || !user.access_token) {
    user = await silentRenewUser();
  }
  if (!user || !user.access_token) {
    await manager.signinRedirect();
    throw new ApiError(401, "Authentification requise. Redirection vers la connexion...");
  }
  return user.access_token;
}

interface RequestOptions extends Omit<RequestInit, "headers"> {
  headers?: Record<string, string>;
  responseType?: "json" | "text";
}

async function apiFetch<T>(
  servicePath: string,
  options: RequestOptions = {}
): Promise<T> {
  const { responseType = "json", ...init } = options;
  const url = `${API_PROXY_BASE}${servicePath}`;
  let token = await getActiveAccessToken();

  const execute = (bearer: string) =>
    fetch(url, {
      ...init,
      headers: {
        ...init.headers,
        Authorization: `Bearer ${bearer}`,
      },
    });

  let response = await execute(token);

  if (response.status === 401) {
    const renewed = await silentRenewUser();
    if (renewed?.access_token) {
      token = renewed.access_token;
      response = await execute(token);
    }
    if (response.status === 401) {
      await getUserManager().signinRedirect();
      throw new ApiError(401, "Session expirée. Redirection vers la connexion...");
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) {
    return undefined as T;
  }
  if (responseType === "text") {
    return text as T;
  }
  return JSON.parse(text) as T;
}

function buildQuery(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    const normalised = typeof value === "string" ? value.trim() : String(value);
    if (!normalised) continue;
    search.set(key, normalised);
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

function jsonBody(payload: unknown): RequestOptions {
  return {
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  };
}

// ============================================================================
// Tickets (/ticket-service)
// ============================================================================

export async function listTickets(customerId?: string): Promise<Ticket[]> {
  return apiFetch<Ticket[]>(`${TICKETS}${buildQuery({ customerId })}`, {
    method: "GET",
  });
}

export async function getTicket(id: number | string): Promise<Ticket> {
  return apiFetch<Ticket>(`${TICKETS}/${id}`, { method: "GET" });
}

export async function getTicketMessages(
  id: number | string
): Promise<TicketMessage[]> {
  return apiFetch<TicketMessage[]>(`${TICKETS}/${id}/messages`, {
    method: "GET",
  });
}

export async function searchTickets(
  params: TicketSearchParams = {},
  signal?: AbortSignal
): Promise<TicketPageResponse> {
  const query = buildQuery({
    q: params.q,
    status: params.status,
    priority: params.priority,
    category: params.category,
    customerId: params.customerId,
    assignedAgentId: params.assignedAgentId,
    createdAfter: params.createdAfter,
    createdBefore: params.createdBefore,
    page: params.page ?? 0,
    size: params.size ?? 20,
  });
  return apiFetch<TicketPageResponse>(`${TICKETS}/search${query}`, {
    method: "GET",
    signal,
  });
}

export async function getRecentTickets(limit = 10): Promise<TicketSummary[]> {
  return apiFetch<TicketSummary[]>(
    `${TICKETS}/recent${buildQuery({ limit })}`,
    { method: "GET" }
  );
}

export async function getTicketOverview(
  staleThresholdHours = 24,
  oldestLimit = 5,
  signal?: AbortSignal
): Promise<TicketOverview> {
  const query = buildQuery({ staleThresholdHours, oldestLimit });
  return apiFetch<TicketOverview>(`${TICKETS}/overview${query}`, {
    method: "GET",
    signal,
  });
}

export async function getCustomerTicketSummary(
  customerId: string,
  recentLimit = 5
): Promise<CustomerTicketSummary> {
  const query = buildQuery({ recentLimit });
  return apiFetch<CustomerTicketSummary>(
    `${TICKETS}/customers/${encodeURIComponent(customerId)}/summary${query}`,
    { method: "GET" }
  );
}

export async function createTicket(
  payload: CreateTicketRequest
): Promise<Ticket> {
  return apiFetch<Ticket>(TICKETS, { method: "POST", ...jsonBody(payload) });
}

export async function replyToTicket(
  id: number | string,
  payload: ReplyTicketRequest
): Promise<Ticket> {
  return apiFetch<Ticket>(`${TICKETS}/${id}/reply`, {
    method: "POST",
    ...jsonBody(payload),
  });
}

export async function updateTicketStatus(
  id: number | string,
  status: TicketStatus
): Promise<Ticket> {
  return apiFetch<Ticket>(`${TICKETS}/${id}/status`, {
    method: "PUT",
    ...jsonBody({ status }),
  });
}

export async function assignTicket(
  id: number | string,
  agentId: string
): Promise<Ticket> {
  const payload: AssignTicketRequest = { agentId };
  return apiFetch<Ticket>(`${TICKETS}/${id}/assignee`, {
    method: "PUT",
    ...jsonBody(payload),
  });
}

// ============================================================================
// Knowledge Documents (/document-service)
// ============================================================================

export interface UploadDocumentParams {
  title?: string;
  uploadedBy?: string;
  signal?: AbortSignal;
}

export async function listDocuments(
  status?: DocumentStatus
): Promise<KnowledgeDocument[]> {
  return apiFetch<KnowledgeDocument[]>(`${DOCUMENTS}${buildQuery({ status })}`, {
    method: "GET",
  });
}

export async function getDocument(
  id: number | string
): Promise<KnowledgeDocument> {
  return apiFetch<KnowledgeDocument>(`${DOCUMENTS}/${id}`, { method: "GET" });
}

export async function getKnowledgeBaseStats(
  signal?: AbortSignal
): Promise<KnowledgeBaseStats> {
  return apiFetch<KnowledgeBaseStats>(`${DOCUMENTS}/stats`, {
    method: "GET",
    signal,
  });
}

export async function uploadDocument(
  file: File,
  params: UploadDocumentParams = {}
): Promise<KnowledgeDocument> {
  const formData = new FormData();
  formData.append("file", file);

  const query = buildQuery({
    title: params.title,
    uploadedBy: params.uploadedBy,
  });

  // Intentionally omit Content-Type so the browser sets the multipart boundary
  return apiFetch<KnowledgeDocument>(`${DOCUMENTS}/upload${query}`, {
    method: "POST",
    body: formData,
    signal: params.signal,
  });
}

export async function reindexDocument(
  id: number | string
): Promise<KnowledgeDocument> {
  return apiFetch<KnowledgeDocument>(`${DOCUMENTS}/${id}/reindex`, {
    method: "POST",
  });
}

export async function deleteDocument(id: number | string): Promise<void> {
  return apiFetch<void>(`${DOCUMENTS}/${id}`, { method: "DELETE" });
}

// ============================================================================
// AI Assistant (/ai-service)
// ============================================================================

export interface AskAiOptions {
  conversationId?: string | null;
  format?: AnswerFormat;
  signal?: AbortSignal;
}

export async function askAiAssistant(
  question: string,
  options: AskAiOptions = {}
): Promise<AiChatResponse> {
  const body: AiChatRequest = {
    conversationId: options.conversationId ?? null,
    question,
    format: options.format ?? "MARKDOWN",
  };
  return apiFetch<AiChatResponse>(`${AI}/chat`, {
    method: "POST",
    ...jsonBody(body),
    signal: options.signal,
  });
}

export async function getAiConversation(
  conversationId: string
): Promise<AiChatMessage[]> {
  return apiFetch<AiChatMessage[]>(
    `${AI}/chat/${encodeURIComponent(conversationId)}`,
    { method: "GET" }
  );
}

export async function analyzeTicket(
  ticketId: number | string,
  options: { focus?: string | null; format?: AnswerFormat; signal?: AbortSignal } = {}
): Promise<TicketAnalysisResponse> {
  return apiFetch<TicketAnalysisResponse>(`${AI}/tickets/${ticketId}/analysis`, {
    method: "POST",
    ...jsonBody({
      focus: options.focus ?? null,
      format: options.format ?? "MARKDOWN",
    }),
    signal: options.signal,
  });
}

export async function getOperationsBriefing(
  options: {
    focus?: string;
    staleThresholdHours?: number;
    format?: AnswerFormat;
    signal?: AbortSignal;
  } = {}
): Promise<OperationsBriefingResponse> {
  const query = buildQuery({
    focus: options.focus,
    staleThresholdHours: options.staleThresholdHours ?? 24,
    format: options.format ?? "MARKDOWN",
  });
  return apiFetch<OperationsBriefingResponse>(
    `${AI}/operations/briefing${query}`,
    { method: "POST", signal: options.signal }
  );
}
