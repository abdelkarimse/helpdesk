import { parseLocalDateTime } from "@/lib/date";
import type { Ticket, TicketMessage, TicketPriority, TicketStatus } from "@/types/helpdesk";

/**
 * ticket-service exposes no analytics endpoints — only GET /api/tickets.
 * Everything an agent or admin needs beyond the raw list is derived here from
 * the ticket + its messages, so the whole dashboard runs off one fetch.
 */

const STAFF_ROLES = new Set(["AGENT", "ADMIN"]);

export function isStaffMessage(message: TicketMessage): boolean {
  return STAFF_ROLES.has((message.senderRole || "").toUpperCase());
}

function timeOf(value: string | null | undefined): number {
  return parseLocalDateTime(value)?.getTime() ?? 0;
}

/** Messages oldest-first. The API returns them in insertion order, but the JPA
 *  mapping guarantees no ordering, so sort defensively. */
export function orderedMessages(ticket: Ticket): TicketMessage[] {
  return [...(ticket.messages ?? [])].sort(
    (a, b) => timeOf(a.createdAt) - timeOf(b.createdAt) || a.id - b.id
  );
}

export function lastMessage(ticket: Ticket): TicketMessage | null {
  const list = orderedMessages(ticket);
  return list.length > 0 ? list[list.length - 1] : null;
}

export function isOpenWork(ticket: Ticket): boolean {
  return ticket.status !== "SOLVED";
}

/** No agent or admin has replied yet — the first-response clock is still running. */
export function needsFirstResponse(ticket: Ticket): boolean {
  return isOpenWork(ticket) && !orderedMessages(ticket).some(isStaffMessage);
}

/** The customer spoke last (or nobody has) and the ticket is not solved. */
export function isAwaitingStaffReply(ticket: Ticket): boolean {
  if (!isOpenWork(ticket)) return false;
  const last = lastMessage(ticket);
  return !last || !isStaffMessage(last);
}

/** "Mine" means this user actually worked the ticket. The backend never sets
 *  assignedAgentId (no assign endpoint exists), so participation is the only
 *  truthful ownership signal available — assignedAgentId is still honoured if
 *  something ever populates it. */
export function isWorkedBy(ticket: Ticket, userId: string): boolean {
  if (!userId) return false;
  if (ticket.assignedAgentId && ticket.assignedAgentId === userId) return true;
  return orderedMessages(ticket).some(
    (m) => isStaffMessage(m) && m.senderId === userId
  );
}

export function hasAiDraft(ticket: Ticket): boolean {
  return Boolean(ticket.suggestedReply && ticket.suggestedReply.trim());
}

/** AI triage writes the category; a ticket keeps category === null until then.
 *  Priority is not a signal — createTicket always seeds it to MEDIUM. */
export function isAiTriaged(ticket: Ticket): boolean {
  return Boolean(ticket.category && ticket.category.trim()) || hasAiDraft(ticket);
}

export function ageInHours(ticket: Ticket, now = Date.now()): number {
  const created = timeOf(ticket.createdAt);
  if (!created) return 0;
  return Math.max(0, (now - created) / 3_600_000);
}

/** Minutes from ticket creation to the first staff reply, or null if none yet. */
export function firstResponseMinutes(ticket: Ticket): number | null {
  const created = timeOf(ticket.createdAt);
  const first = orderedMessages(ticket).find(isStaffMessage);
  if (!created || !first) return null;
  const replied = timeOf(first.createdAt);
  if (!replied) return null;
  return Math.max(0, (replied - created) / 60_000);
}

/**
 * Minutes from creation to resolution. updatedAt is a proxy for "solved at" —
 * the entity has no solvedAt column, so any later edit moves it.
 */
export function resolutionMinutes(ticket: Ticket): number | null {
  if (ticket.status !== "SOLVED") return null;
  const created = timeOf(ticket.createdAt);
  const solved = timeOf(ticket.updatedAt);
  if (!created || !solved || solved < created) return null;
  return (solved - created) / 60_000;
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export function formatDuration(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes)) return "—";
  if (minutes < 1) return "< 1 min";
  if (minutes < 60) return `${Math.round(minutes)} min`;
  const hours = minutes / 60;
  if (hours < 24) return `${hours.toFixed(hours < 10 ? 1 : 0)} h`;
  const days = hours / 24;
  return `${days.toFixed(days < 10 ? 1 : 0)} j`;
}

export interface DayBucket {
  /** Local calendar day, yyyy-mm-dd. */
  key: string;
  label: string;
  created: number;
  solved: number;
}

/**
 * Tickets created per local calendar day over the trailing `days` window.
 * `solved` counts tickets whose updatedAt lands in the bucket and whose status
 * is SOLVED — the entity has no solvedAt column, so it is an approximation.
 */
export function dailyVolume(
  tickets: Ticket[],
  days = 14,
  now = new Date()
): DayBucket[] {
  const buckets = new Map<string, DayBucket>();
  const dayKey = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;

  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));

  for (let i = 0; i < days; i += 1) {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    buckets.set(dayKey(day), {
      key: dayKey(day),
      label: new Intl.DateTimeFormat("fr-FR", {
        day: "numeric",
        month: "short",
      }).format(day),
      created: 0,
      solved: 0,
    });
  }

  for (const ticket of tickets) {
    const created = parseLocalDateTime(ticket.createdAt);
    if (created) {
      const bucket = buckets.get(dayKey(created));
      if (bucket) bucket.created += 1;
    }
    if (ticket.status === "SOLVED") {
      const solved = parseLocalDateTime(ticket.updatedAt);
      if (solved) {
        const bucket = buckets.get(dayKey(solved));
        if (bucket) bucket.solved += 1;
      }
    }
  }

  return Array.from(buckets.values());
}

export interface Distribution<K extends string = string> {
  key: K;
  label: string;
  count: number;
}

function tally<K extends string>(
  tickets: Ticket[],
  keyOf: (t: Ticket) => K | null
): Map<K, number> {
  const counts = new Map<K, number>();
  for (const ticket of tickets) {
    const key = keyOf(ticket);
    if (key === null) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export interface AgentWorkload {
  agentId: string;
  replies: number;
  ticketsTouched: number;
  ticketsSolved: number;
}

export interface HelpdeskStats {
  total: number;
  open: number;
  inProgress: number;
  solved: number;
  solveRate: number;
  needsFirstResponse: number;
  awaitingReply: number;
  aiTriaged: number;
  aiDrafts: number;
  aiCoverage: number;
  medianFirstResponse: number | null;
  medianResolution: number | null;
  byStatus: Distribution<TicketStatus>[];
  byPriority: Distribution<TicketPriority>[];
  byCategory: Distribution[];
  agents: AgentWorkload[];
  oldestOpen: Ticket[];
  uniqueCustomers: number;
}

const STATUS_LABELS: Record<TicketStatus, string> = {
  OPEN: "Ouvert",
  IN_PROGRESS: "En cours",
  SOLVED: "Résolu",
};

const PRIORITY_LABELS: Record<TicketPriority, string> = {
  HIGH: "Haute",
  MEDIUM: "Moyenne",
  LOW: "Basse",
};

const STATUS_ORDER: TicketStatus[] = ["OPEN", "IN_PROGRESS", "SOLVED"];
const PRIORITY_ORDER: TicketPriority[] = ["HIGH", "MEDIUM", "LOW"];

export function computeStats(tickets: Ticket[], now = Date.now()): HelpdeskStats {
  const total = tickets.length;

  const statusCounts = tally<TicketStatus>(tickets, (t) => t.status);
  const priorityCounts = tally<TicketPriority>(tickets, (t) => t.priority);
  const categoryCounts = tally(tickets, (t) =>
    t.category && t.category.trim() ? t.category.trim() : null
  );

  const solved = statusCounts.get("SOLVED") ?? 0;
  const aiTriaged = tickets.filter(isAiTriaged).length;

  // One pass over every message builds the agent leaderboard.
  const workload = new Map<string, AgentWorkload>();
  for (const ticket of tickets) {
    const seenOnTicket = new Set<string>();
    for (const message of orderedMessages(ticket)) {
      if (!isStaffMessage(message) || !message.senderId) continue;
      const entry = workload.get(message.senderId) ?? {
        agentId: message.senderId,
        replies: 0,
        ticketsTouched: 0,
        ticketsSolved: 0,
      };
      entry.replies += 1;
      if (!seenOnTicket.has(message.senderId)) {
        seenOnTicket.add(message.senderId);
        entry.ticketsTouched += 1;
        if (ticket.status === "SOLVED") entry.ticketsSolved += 1;
      }
      workload.set(message.senderId, entry);
    }
  }

  const firstResponses = tickets
    .map(firstResponseMinutes)
    .filter((v): v is number => v !== null);
  const resolutions = tickets
    .map(resolutionMinutes)
    .filter((v): v is number => v !== null);

  return {
    total,
    open: statusCounts.get("OPEN") ?? 0,
    inProgress: statusCounts.get("IN_PROGRESS") ?? 0,
    solved,
    solveRate: total === 0 ? 0 : solved / total,
    needsFirstResponse: tickets.filter(needsFirstResponse).length,
    awaitingReply: tickets.filter(isAwaitingStaffReply).length,
    aiTriaged,
    aiDrafts: tickets.filter(hasAiDraft).length,
    aiCoverage: total === 0 ? 0 : aiTriaged / total,
    medianFirstResponse: median(firstResponses),
    medianResolution: median(resolutions),
    byStatus: STATUS_ORDER.map((key) => ({
      key,
      label: STATUS_LABELS[key],
      count: statusCounts.get(key) ?? 0,
    })),
    byPriority: PRIORITY_ORDER.map((key) => ({
      key,
      label: PRIORITY_LABELS[key],
      count: priorityCounts.get(key) ?? 0,
    })),
    byCategory: Array.from(categoryCounts.entries())
      .map(([key, count]) => ({ key, label: key, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
    agents: Array.from(workload.values()).sort(
      (a, b) => b.ticketsTouched - a.ticketsTouched || b.replies - a.replies
    ),
    oldestOpen: tickets
      .filter(isOpenWork)
      .sort((a, b) => ageInHours(b, now) - ageInHours(a, now))
      .slice(0, 8),
    uniqueCustomers: new Set(tickets.map((t) => t.customerId).filter(Boolean))
      .size,
  };
}
