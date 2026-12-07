"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Inbox,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import {
  CategoryBadge,
  PriorityBadge,
  StatusBadge,
} from "@/components/StatusBadges";
import { ApiError, listTickets } from "@/lib/api";
import { formatRelativeTime, parseLocalDateTime } from "@/lib/date";
import {
  hasAiDraft,
  isAwaitingStaffReply,
  isOpenWork,
  isWorkedBy,
  needsFirstResponse,
} from "@/lib/ticketInsights";
import type { Ticket, TicketPriority, TicketStatus } from "@/types/helpdesk";

interface TicketListViewProps {
  mode: "customer" | "agent";
}

type SortOption = "newest" | "oldest" | "priority";

/**
 * Agent work lanes. The backend has no assignment or SLA fields, so each lane
 * is a predicate over the ticket and its message thread.
 */
type AgentLane = "ALL" | "UNANSWERED" | "AWAITING" | "MINE" | "AI_DRAFT";

const LANE_PREDICATES: Record<
  AgentLane,
  (ticket: Ticket, userId: string) => boolean
> = {
  ALL: () => true,
  UNANSWERED: (t) => needsFirstResponse(t),
  AWAITING: (t) => isAwaitingStaffReply(t),
  MINE: (t, userId) => isWorkedBy(t, userId) && isOpenWork(t),
  AI_DRAFT: (t) => hasAiDraft(t) && isOpenWork(t),
};

const LANES: { key: AgentLane; label: string; hint: string }[] = [
  { key: "ALL", label: "Tous les tickets", hint: "Tout ce qui se trouve dans la file" },
  {
    key: "UNANSWERED",
    label: "Première réponse attendue",
    hint: "Aucun agent n’a encore répondu",
  },
  {
    key: "AWAITING",
    label: "En attente de réponse",
    hint: "Le client a parlé en dernier",
  },
  {
    key: "MINE",
    label: "Mes tickets en cours",
    hint: "Tickets sur lesquels vous avez répondu",
  },
  {
    key: "AI_DRAFT",
    label: "Brouillon IA prêt",
    hint: "Une réponse suggérée existe",
  },
];

const PRIORITY_RANK: Record<TicketPriority, number> = {
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

const PAGE_SIZE = 10;

export function TicketListView({ mode }: TicketListViewProps) {
  const { sub, isCustomerView } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiError | Error | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TicketStatus | "ALL">("ALL");
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | "ALL">(
    "ALL"
  );
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [lane, setLane] = useState<AgentLane>("ALL");
  const [page, setPage] = useState(1);

  const fetchTickets = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data =
        mode === "customer" ? await listTickets(sub) : await listTickets();
      setTickets(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err
          : new Error("Échec du chargement des tickets.")
      );
    } finally {
      setIsLoading(false);
    }
  }, [mode, sub]);

  useEffect(() => {
    if (mode === "customer" && !sub) return;
    fetchTickets();
  }, [fetchTickets, mode, sub]);

  const counts = useMemo(() => {
    return {
      total: tickets.length,
      open: tickets.filter((t) => t.status === "OPEN").length,
      inProgress: tickets.filter((t) => t.status === "IN_PROGRESS").length,
      solved: tickets.filter((t) => t.status === "SOLVED").length,
    };
  }, [tickets]);

  const laneCounts = useMemo(() => {
    const counts = {} as Record<AgentLane, number>;
    for (const { key } of LANES) {
      counts[key] = tickets.filter((t) => LANE_PREDICATES[key](t, sub)).length;
    }
    return counts;
  }, [tickets, sub]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    const laneMatches = LANE_PREDICATES[lane];
    const list = tickets.filter((t) => {
      if (mode === "agent" && !laneMatches(t, sub)) return false;
      if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
      if (priorityFilter !== "ALL" && t.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        String(t.id).includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.category || "").toLowerCase().includes(q) ||
        t.customerId.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      if (sortBy === "priority") {
        const ra = a.priority ? PRIORITY_RANK[a.priority] ?? 0 : 0;
        const rb = b.priority ? PRIORITY_RANK[b.priority] ?? 0 : 0;
        if (rb !== ra) return rb - ra;
      }
      const ta = parseLocalDateTime(a.createdAt)?.getTime() ?? 0;
      const tb = parseLocalDateTime(b.createdAt)?.getTime() ?? 0;
      return sortBy === "oldest" ? ta - tb : tb - ta;
    });

    return list;
  }, [tickets, search, statusFilter, priorityFilter, sortBy, lane, mode, sub]);

  const totalPages = Math.max(1, Math.ceil(filteredTickets.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedTickets = filteredTickets.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, priorityFilter, sortBy, lane]);

  return (
    <div className="space-y-6">
      {/* Agent Work Lanes — what to pick up next, before any status slicing */}
      {mode === "agent" && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Files de travail">
          {LANES.map(({ key, label, hint }) => {
            const active = lane === key;
            const count = laneCounts[key] ?? 0;
            const urgent = key === "UNANSWERED" && count > 0;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setLane(key)}
                title={hint}
                aria-pressed={active}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? "border-helpdesk-300 bg-helpdesk-50 text-helpdesk-800 ring-1 ring-helpdesk-200"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                {key === "AI_DRAFT" && <Sparkles className="h-3.5 w-3.5" />}
                {label}
                <span
                  className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                    urgent
                      ? "bg-rose-100 text-rose-700"
                      : active
                        ? "bg-white text-helpdesk-700"
                        : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <button
          type="button"
          onClick={() => setStatusFilter("ALL")}
          className={`rounded-2xl border p-4 text-left transition ${
            statusFilter === "ALL"
              ? "border-helpdesk-300 bg-helpdesk-50/50 ring-1 ring-helpdesk-200"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <p className="text-xs font-medium text-slate-500">
            Total des tickets
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {counts.total}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("OPEN")}
          className={`rounded-2xl border p-4 text-left transition ${
            statusFilter === "OPEN"
              ? "border-blue-300 bg-blue-50/50 ring-1 ring-blue-200"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <p className="text-xs font-medium text-slate-500">Ouverts</p>
          <p className="mt-1 text-2xl font-bold text-blue-700">{counts.open}</p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("IN_PROGRESS")}
          className={`rounded-2xl border p-4 text-left transition ${
            statusFilter === "IN_PROGRESS"
              ? "border-amber-300 bg-amber-50/50 ring-1 ring-amber-200"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <p className="text-xs font-medium text-slate-500">En cours</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">
            {counts.inProgress}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("SOLVED")}
          className={`rounded-2xl border p-4 text-left transition ${
            statusFilter === "SOLVED"
              ? "border-emerald-300 bg-emerald-50/50 ring-1 ring-emerald-200"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <p className="text-xs font-medium text-slate-500">Résolus</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {counts.solved}
          </p>
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              mode === "agent"
                ? "Rechercher par #id, objet, catégorie ou customerId..."
                : "Rechercher par #id, objet ou catégorie..."
            }
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-helpdesk-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-helpdesk-500/15"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as TicketStatus | "ALL")
            }
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-helpdesk-500 focus:outline-none"
          >
            <option value="ALL">Tous les statuts</option>
            <option value="OPEN">Ouvert</option>
            <option value="IN_PROGRESS">En cours</option>
            <option value="SOLVED">Résolu</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as TicketPriority | "ALL")
            }
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-helpdesk-500 focus:outline-none"
          >
            <option value="ALL">Toutes les priorités</option>
            <option value="HIGH">Haute</option>
            <option value="MEDIUM">Moyenne</option>
            <option value="LOW">Basse</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-helpdesk-500 focus:outline-none"
          >
            <option value="newest">Plus récents d’abord</option>
            <option value="oldest">Plus anciens d’abord</option>
            <option value="priority">Priorité la plus haute</option>
          </select>

          <button
            type="button"
            onClick={fetchTickets}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
            />
            Actualiser
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold">
                {error instanceof ApiError
                  ? `${error.errorLabel} (${error.status})`
                  : "Impossible de charger les tickets"}
              </p>
              <p className="mt-0.5 text-xs text-rose-800">{error.message}</p>
              {error instanceof ApiError && error.requestId && (
                <p className="mt-1 font-mono text-[11px] text-rose-700">
                  requestId: {error.requestId}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={fetchTickets}
            className="shrink-0 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 shadow-sm ring-1 ring-rose-200 hover:bg-rose-100"
          >
            Réessayer
          </button>
        </div>
      )}

      {/* Ticket List */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {isLoading && tickets.length === 0 ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="animate-pulse p-5">
                <div className="h-4 w-1/3 rounded bg-slate-200" />
                <div className="mt-2.5 h-3 w-2/3 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : paginatedTickets.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Inbox className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-900">
              {tickets.length === 0
                ? "Aucun ticket pour le moment"
                : "Aucun ticket ne correspond à vos filtres"}
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              {tickets.length === 0
                ? mode === "customer"
                  ? "Créez votre premier ticket de support : notre triage IA l’orientera."
                  : "La file de support est actuellement vide."
                : "Essayez d’effacer la recherche ou de modifier les filtres de statut et de priorité."}
            </p>
            {tickets.length === 0 && mode === "customer" && isCustomerView && (
              <Link
                href="/tickets/new"
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-helpdesk-600 px-4 py-2 text-xs font-semibold text-white hover:bg-helpdesk-700"
              >
                <Plus className="h-4 w-4" />
                Créer un ticket
              </Link>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {paginatedTickets.map((ticket) => (
              <li key={ticket.id}>
                <Link
                  href={`/tickets/${ticket.id}`}
                  className="block px-5 py-4 transition hover:bg-slate-50/80"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-400">
                          #{ticket.id}
                        </span>
                        <StatusBadge status={ticket.status} />
                        <PriorityBadge priority={ticket.priority} />
                        <CategoryBadge category={ticket.category} />
                        {mode === "agent" && ticket.suggestedReply && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-helpdesk-50 px-2 py-0.5 text-[11px] font-medium text-helpdesk-700">
                            <Sparkles className="h-3 w-3" />
                            Brouillon IA prêt
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 truncate text-sm font-semibold text-slate-900 sm:text-base">
                        {ticket.subject}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600 sm:text-sm">
                        {ticket.description}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-row items-center justify-between gap-4 text-xs text-slate-500 sm:flex-col sm:items-end">
                      <span>{formatRelativeTime(ticket.createdAt)}</span>
                      <div className="flex items-center gap-3">
                        {mode === "agent" && (
                          <span className="max-w-[140px] truncate font-mono text-[11px] text-slate-400">
                            {ticket.customerId}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          <MessageSquare className="h-3 w-3" />
                          {ticket.messages?.length ?? 0}
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {/* Client-side Pagination */}
        {filteredTickets.length > PAGE_SIZE && (
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/60 px-5 py-3 text-xs text-slate-600">
            <span>
              Affichage de{" "}
              <span className="font-semibold text-slate-900">
                {(currentPage - 1) * PAGE_SIZE + 1}
              </span>
              –
              <span className="font-semibold text-slate-900">
                {Math.min(currentPage * PAGE_SIZE, filteredTickets.length)}
              </span>{" "}
              sur{" "}
              <span className="font-semibold text-slate-900">
                {filteredTickets.length}
              </span>
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Précédent
              </button>
              <span className="px-2 font-medium">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Suivant
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
