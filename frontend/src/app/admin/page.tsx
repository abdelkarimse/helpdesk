"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  Clock,
  Inbox,
  RefreshCw,
  Sparkles,
  Timer,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  BarList,
  PanelCard,
  RatioMeter,
  StatTile,
  StatusMixBar,
  VolumeChart,
} from "@/components/Metrics";
import {
  CategoryBadge,
  DocumentStatusBadge,
  PriorityBadge,
  StatusBadge,
} from "@/components/StatusBadges";
import { ApiError, listDocuments, listTickets } from "@/lib/api";
import { formatRelativeTime } from "@/lib/date";
import {
  ageInHours,
  computeStats,
  dailyVolume,
  formatDuration,
  type Distribution,
} from "@/lib/ticketInsights";
import {
  OperationsBriefingCard,
  OperationsOverview,
} from "@/components/OperationsBriefing";
import type { KnowledgeDocument, Ticket } from "@/types/helpdesk";

export default function AdminDashboardPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiError | Error | null>(null);
  // The knowledge panel is secondary: document-service being down must not
  // blank the ticket analytics, so its failure is tracked separately.
  const [documentsError, setDocumentsError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setDocumentsError(null);

    const [ticketResult, documentResult] = await Promise.allSettled([
      listTickets(),
      listDocuments(),
    ]);

    if (ticketResult.status === "fulfilled") {
      setTickets(Array.isArray(ticketResult.value) ? ticketResult.value : []);
    } else {
      const reason = ticketResult.reason;
      setError(
        reason instanceof Error
          ? reason
          : new Error("Échec du chargement des tickets.")
      );
    }

    if (documentResult.status === "fulfilled") {
      setDocuments(
        Array.isArray(documentResult.value) ? documentResult.value : []
      );
    } else {
      const reason = documentResult.reason;
      setDocumentsError(
        reason instanceof Error
          ? reason
          : new Error("Échec du chargement des documents de connaissances.")
      );
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const stats = useMemo(() => computeStats(tickets), [tickets]);
  const volume = useMemo(() => dailyVolume(tickets, 14), [tickets]);

  const documentsByStatus = useMemo<Distribution[]>(() => {
    const counts = new Map<string, number>();
    for (const doc of documents) {
      const key = (doc.status || "UNKNOWN").toUpperCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([key, count]) => ({ key, label: key, count }))
      .sort((a, b) => b.count - a.count);
  }, [documents]);

  const activeWorkload = stats.open + stats.inProgress;

  return (
    <AppShell
      title="Tableau de bord admin"
      subtitle="Santé des services, charge de la file, couverture du triage IA et activité des agents"
      requiredRoles={["ADMIN"]}
      actions={
        <button
          type="button"
          onClick={fetchAll}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
          />
          <span className="hidden sm:inline">Actualiser</span>
        </button>
      }
    >
      <div className="space-y-6">
        {error && (
          <div className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <p className="font-semibold">
                  {error instanceof ApiError
                    ? `${error.errorLabel} (${error.status})`
                    : "Impossible de charger les données du tableau de bord"}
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
              onClick={fetchAll}
              className="shrink-0 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 shadow-sm ring-1 ring-rose-200 hover:bg-rose-100"
            >
              Réessayer
            </button>
          </div>
        )}

        <OperationsOverview staleThresholdHours={24} />

        <OperationsBriefingCard staleThresholdHours={24} />

        {isLoading && tickets.length === 0 ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-[104px] animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="h-3 w-2/3 rounded bg-slate-100" />
                <div className="mt-4 h-6 w-1/3 rounded bg-slate-200" />
              </div>
            ))}
          </div>
        ) : (
          <>
            {/* Headline numbers are stat tiles, not a chart: five scalars with
                no shared scale have nothing to compare against each other. */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <StatTile
                label="Total des tickets"
                value={stats.total}
                hint={`${stats.uniqueCustomers} client${
                  stats.uniqueCustomers === 1 ? "" : "s"
                }`}
                icon={Inbox}
              />
              <StatTile
                label="Charge active"
                value={activeWorkload}
                hint={`${stats.open} ouverts · ${stats.inProgress} en cours`}
                tone="info"
                icon={TrendingUp}
              />
              <StatTile
                label="Première réponse attendue"
                value={stats.needsFirstResponse}
                hint="Aucune réponse d’agent"
                tone={stats.needsFirstResponse > 0 ? "critical" : "positive"}
                icon={Timer}
              />
              <StatTile
                label="Première réponse médiane"
                value={formatDuration(stats.medianFirstResponse)}
                hint={
                  stats.medianFirstResponse === null
                    ? "Aucune réponse enregistrée"
                    : "Création → première réponse d’un agent"
                }
                icon={Clock}
              />
              <StatTile
                label="Résolution médiane"
                value={formatDuration(stats.medianResolution)}
                hint="Création → résolu (approx.)"
                tone="positive"
                icon={UserCheck}
              />
            </div>

            <PanelCard
              title="Volume de tickets"
              description="Créés par rapport aux résolus, sur les 14 derniers jours"
            >
              <VolumeChart buckets={volume} />
            </PanelCard>

            <div className="grid gap-5 lg:grid-cols-3">
              <PanelCard
                title="Répartition par statut"
                description={`${stats.total} ticket${
                  stats.total === 1 ? "" : "s"
                } sur l’ensemble du cycle de vie`}
              >
                <StatusMixBar items={stats.byStatus} />
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <RatioMeter
                    label="Taux de résolution"
                    ratio={stats.solveRate}
                    caption={`${stats.solved} ticket(s) résolus sur ${stats.total}`}
                  />
                </div>
              </PanelCard>

              <PanelCard
                title="Répartition par priorité"
                description="Définie par le triage IA ; MOYENNE jusqu’au triage"
              >
                <BarList
                  items={stats.byPriority}
                  total={stats.total}
                  emptyLabel="Aucun ticket pour le moment"
                  renderLabel={(item) => <PriorityBadge priority={item.key} />}
                />
              </PanelCard>

              <PanelCard
                title="Principales catégories"
                description="Renseignées par le listener de triage d’ai-service"
              >
                <BarList
                  items={stats.byCategory}
                  total={stats.total}
                  max={7}
                  emptyLabel="Aucun ticket n’a encore été catégorisé"
                  renderLabel={(item) => <CategoryBadge category={item.label} />}
                />
              </PanelCard>
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              <PanelCard
                title="Couverture du triage IA"
                description="Part des tickets enrichis par ai-service"
              >
                <div className="space-y-4">
                  <RatioMeter
                    label="Catégorisés ou avec brouillon"
                    ratio={stats.aiCoverage}
                    caption={`${stats.aiTriaged} ticket(s) sur ${stats.total}`}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <StatTile
                      label="Brouillons IA prêts"
                      value={stats.aiDrafts}
                      hint="suggestedReply renseigné"
                      tone="info"
                      icon={Sparkles}
                    />
                    <StatTile
                      label="Non triés"
                      value={stats.total - stats.aiTriaged}
                      hint="Ni catégorie ni brouillon"
                      tone={
                        stats.total - stats.aiTriaged > 0
                          ? "warning"
                          : "positive"
                      }
                      icon={AlertTriangle}
                    />
                  </div>
                  {stats.total > 0 && stats.aiTriaged === 0 && (
                    <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                      Aucun triage n’a eu lieu. Vérifiez qu’ai-service
                      consomme bien la file{" "}
                      <span className="font-mono">ticket.created</span> dans
                      RabbitMQ.
                    </p>
                  )}
                </div>
              </PanelCard>

              <PanelCard
                title="Activité des agents"
                description="Déduite de qui a répondu — l’API n’a pas d’assignation"
                action={
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    <Users className="h-3 w-3" />
                    {stats.agents.length}
                  </span>
                }
              >
                {stats.agents.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    Aucun agent n’a encore répondu à un ticket
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {stats.agents.slice(0, 6).map((agent) => (
                      <li
                        key={agent.agentId}
                        className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <span
                          className="min-w-0 flex-1 truncate font-mono text-[11px] text-slate-600"
                          title={agent.agentId}
                        >
                          {agent.agentId}
                        </span>
                        <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums">
                          <span className="text-slate-500">
                            <span className="font-semibold text-slate-900">
                              {agent.ticketsTouched}
                            </span>{" "}
                            tickets
                          </span>
                          <span className="text-slate-500">
                            <span className="font-semibold text-emerald-700">
                              {agent.ticketsSolved}
                            </span>{" "}
                            résolus
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </PanelCard>

              <PanelCard
                title="Base de connaissances"
                description="Documents qui alimentent les réponses de l’IA"
                action={
                  <Link
                    href="/knowledge"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <BookOpen className="h-3 w-3" />
                    Gérer
                  </Link>
                }
              >
                {documentsError ? (
                  <p className="rounded-xl bg-rose-50 px-3 py-2 text-[11px] text-rose-900">
                    document-service injoignable — {documentsError.message}
                  </p>
                ) : documents.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    Aucun document importé pour le moment
                  </p>
                ) : (
                  <>
                    <p className="text-2xl font-bold tabular-nums text-slate-900">
                      {documents.length}
                    </p>
                    <p className="mb-4 text-[11px] text-slate-500">
                      sources indexées
                    </p>
                    <ul className="flex flex-wrap gap-2">
                      {documentsByStatus.map((item) => (
                        <li key={item.key} className="flex items-center gap-1.5">
                          <DocumentStatusBadge status={item.label} />
                          <span className="text-xs font-semibold tabular-nums text-slate-700">
                            {item.count}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </PanelCard>
            </div>

            <PanelCard
              title="Ancienneté du backlog"
              description="Tickets non résolus les plus anciens — ceux à risque"
              action={
                <Link
                  href="/queue"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Inbox className="h-3 w-3" />
                  Ouvrir la file
                </Link>
              }
            >
              {stats.oldestOpen.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Rien n’attend — tous les tickets sont résolus.
                </p>
              ) : (
                <div className="-mx-5 overflow-x-auto px-5">
                  <table className="w-full min-w-[640px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] uppercase tracking-wide text-slate-500">
                        <th scope="col" className="pb-2 font-semibold">
                          Ticket
                        </th>
                        <th scope="col" className="pb-2 font-semibold">
                          Statut
                        </th>
                        <th scope="col" className="pb-2 font-semibold">
                          Priorité
                        </th>
                        <th scope="col" className="pb-2 text-right font-semibold">
                          Ancienneté
                        </th>
                        <th scope="col" className="pb-2 text-right font-semibold">
                          Dernière activité
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {stats.oldestOpen.map((ticket) => {
                        const hours = ageInHours(ticket);
                        return (
                          <tr key={ticket.id} className="hover:bg-slate-50/70">
                            <td className="py-2.5 pr-3">
                              <Link
                                href={`/tickets/${ticket.id}`}
                                className="flex min-w-0 items-center gap-2"
                              >
                                <span className="font-mono text-[11px] font-semibold text-slate-400">
                                  #{ticket.id}
                                </span>
                                <span className="truncate font-medium text-slate-900 hover:underline">
                                  {ticket.subject}
                                </span>
                              </Link>
                            </td>
                            <td className="py-2.5 pr-3">
                              <StatusBadge status={ticket.status} />
                            </td>
                            <td className="py-2.5 pr-3">
                              <PriorityBadge priority={ticket.priority} />
                            </td>
                            <td
                              className={`py-2.5 pr-3 text-right font-semibold tabular-nums ${
                                hours >= 48 ? "text-rose-700" : "text-slate-700"
                              }`}
                            >
                              {formatDuration(hours * 60)}
                            </td>
                            <td className="py-2.5 text-right text-slate-500">
                              {formatRelativeTime(ticket.updatedAt)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </PanelCard>

            <p className="px-1 text-[11px] leading-relaxed text-slate-400">
              Tous les chiffres sont calculés dans le navigateur à partir de{" "}
              <span className="font-mono">GET /api/tickets</span> —
              ticket-service n’expose aucun endpoint d’analytique. Le temps de
              résolution utilise <span className="font-mono">updatedAt</span> à
              la place d’un horodatage de résolution, et l’activité des agents
              est déduite de l’auteur des messages car l’API n’a pas
              d’opération d’assignation de ticket.
            </p>
          </>
        )}
      </div>
    </AppShell>
  );
}
