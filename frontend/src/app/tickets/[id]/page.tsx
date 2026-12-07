"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Sparkles,
  User,
  Wand2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import {
  CategoryBadge,
  PriorityBadge,
  RoleBadge,
  StatusBadge,
} from "@/components/StatusBadges";
import { ApiError, getTicket, replyToTicket } from "@/lib/api";
import {
  TicketAiAnalysis,
  TicketWorkflowActions,
} from "@/components/TicketCopilot";
import { formatLocalDateTime, formatRelativeTime } from "@/lib/date";
import type { Ticket } from "@/types/helpdesk";

function TicketDetailContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const ticketId = params?.id;
  const triagePendingParam = searchParams.get("triage") === "pending";

  const { sub, primaryRole, isAgent } = useAuth();

  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiError | Error | null>(null);

  const [replyContent, setReplyContent] = useState("");
  const [markSolved, setMarkSolved] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  const [isPollingTriage, setIsPollingTriage] = useState(false);
  const pollCountRef = useRef(0);

  const fetchTicket = useCallback(
    async (silent = false) => {
      if (!ticketId) return;
      if (!silent) setIsLoading(true);
      setError(null);
      try {
        const data = await getTicket(ticketId);
        setTicket(data);
        return data;
      } catch (err) {
        setError(
          err instanceof Error
            ? err
            : new Error("Impossible de charger le ticket.")
        );
        return null;
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [ticketId]
  );

  useEffect(() => {
    fetchTicket(false);
  }, [fetchTicket]);

  // Poll for asynchronous AI triage output (category, priority, suggestedReply)
  useEffect(() => {
    if (!ticket) return;
    const needsTriage =
      triagePendingParam &&
      (!ticket.priority || !ticket.category || !ticket.suggestedReply);

    if (!needsTriage || pollCountRef.current >= 8) {
      setIsPollingTriage(false);
      return;
    }

    setIsPollingTriage(true);
    const timer = setTimeout(async () => {
      pollCountRef.current += 1;
      await fetchTicket(true);
    }, 2500);

    return () => clearTimeout(timer);
  }, [ticket, triagePendingParam, fetchTicket]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket || !replyContent.trim() || !sub) return;

    setIsSendingReply(true);
    setReplyError(null);
    try {
      const updated = await replyToTicket(ticket.id, {
        senderId: sub,
        senderRole: primaryRole,
        content: replyContent.trim(),
        markSolved,
      });
      setTicket(updated);
      setReplyContent("");
      setMarkSolved(false);
    } catch (err) {
      setReplyError(
        err instanceof ApiError
          ? `${err.errorLabel} (${err.status}): ${err.message}`
          : "Échec de l’envoi de la réponse."
      );
    } finally {
      setIsSendingReply(false);
    }
  };

  const backHref = isAgent ? "/queue" : "/tickets";

  return (
    <AppShell
      title={ticket ? `Ticket #${ticket.id}` : `Ticket #${ticketId ?? ""}`}
      subtitle={ticket ? ticket.subject : "Chargement du ticket..."}
      actions={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fetchTicket(false)}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:text-sm"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
            />
            Actualiser
          </button>
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour
          </Link>
        </div>
      }
    >
      {isLoading && !ticket ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
          <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      ) : error && !ticket ? (
        <div className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            Ticket indisponible
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            {error instanceof ApiError && error.status === 500
              ? "Ce ticket est introuvable ou le serveur a rencontré une erreur."
              : error.message}
          </p>
          {error instanceof ApiError && (
            <p className="mt-2 font-mono text-xs text-slate-400">
              HTTP {error.status}
              {error.requestId ? ` • requestId: ${error.requestId}` : ""}
            </p>
          )}
          <Link
            href={backHref}
            className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-helpdesk-600 px-4 py-2 text-sm font-semibold text-white hover:bg-helpdesk-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Revenir aux tickets
          </Link>
        </div>
      ) : ticket ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Main Column: Description, Thread & Reply */}
          <div className="space-y-6 lg:col-span-2">
            {isPollingTriage && (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-helpdesk-200 bg-helpdesk-50 px-4 py-3 text-xs font-medium text-helpdesk-800">
                <div className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-helpdesk-600" />
                  <span>
                    Le triage IA analyse ce ticket (catégorie, priorité et
                    réponse suggérée)...
                  </span>
                </div>
              </div>
            )}

            {/* Original Ticket Card */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={ticket.status} />
                <PriorityBadge priority={ticket.priority} />
                <CategoryBadge category={ticket.category} />
              </div>

              <h2 className="mt-3 text-lg font-bold text-slate-900 sm:text-xl">
                {ticket.subject}
              </h2>

              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                {ticket.description}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <span>
                  Ouvert le {formatLocalDateTime(ticket.createdAt)} (
                  {formatRelativeTime(ticket.createdAt)})
                </span>
                <span>•</span>
                <span>
                  Mis à jour {formatRelativeTime(ticket.updatedAt)}
                </span>
              </div>
            </section>

            {isAgent && (
              <TicketAiAnalysis
                ticket={ticket}
                onUseAnswer={(text) => setReplyContent(text)}
              />
            )}

            {/* Conversation Thread */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <MessageSquare className="h-4 w-4 text-slate-400" />
                  Conversation ({ticket.messages?.length ?? 0})
                </h3>
              </div>

              {!ticket.messages || ticket.messages.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
                  Aucune réponse pour le moment. Ajoutez un message ci-dessous
                  pour démarrer la conversation.
                </div>
              ) : (
                <div className="space-y-4">
                  {ticket.messages.map((msg) => {
                    const isStaff =
                      msg.senderRole?.toUpperCase() === "AGENT" ||
                      msg.senderRole?.toUpperCase() === "ADMIN";
                    return (
                      <div
                        key={msg.id}
                        className={`rounded-2xl border p-4 ${
                          isStaff
                            ? "border-helpdesk-100 bg-helpdesk-50/40"
                            : "border-slate-200 bg-slate-50/60"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div
                              className={`flex h-6 w-6 items-center justify-center rounded-full ${
                                isStaff
                                  ? "bg-helpdesk-600 text-white"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              <User className="h-3.5 w-3.5" />
                            </div>
                            <span className="font-mono text-xs font-semibold text-slate-800">
                              {msg.senderId}
                            </span>
                            <RoleBadge role={msg.senderRole} />
                          </div>
                          <span className="text-xs text-slate-400">
                            {formatLocalDateTime(msg.createdAt)}
                          </span>
                        </div>
                        <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
                          {msg.content}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Agent-only AI Suggested Reply Prefill */}
              {isAgent && ticket.suggestedReply && (
                <div className="mt-6 rounded-2xl border border-helpdesk-200 bg-gradient-to-br from-helpdesk-50/90 to-violet-50/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-helpdesk-900">
                      <Sparkles className="h-4 w-4 text-helpdesk-600" />
                      Réponse suggérée par l’IA (agents uniquement)
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyContent(ticket.suggestedReply || "")}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-helpdesk-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-helpdesk-700"
                    >
                      <Wand2 className="h-3.5 w-3.5" />
                      Pré-remplir la réponse
                    </button>
                  </div>
                  <p className="mt-2.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-700 sm:text-sm">
                    {ticket.suggestedReply}
                  </p>
                </div>
              )}

              {/* Reply Composer */}
              <form
                onSubmit={handleSendReply}
                className="mt-6 space-y-3 border-t border-slate-100 pt-5"
              >
                {replyError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                    {replyError}
                  </div>
                )}

                <label
                  htmlFor="reply-box"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
                >
                  Répondre en tant que {primaryRole}
                </label>
                <textarea
                  id="reply-box"
                  rows={4}
                  required
                  value={replyContent}
                  onChange={(e) => setReplyContent(e.target.value)}
                  placeholder="Rédigez votre réponse..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-helpdesk-500 focus:outline-none focus:ring-2 focus:ring-helpdesk-500/15"
                />

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                    <input
                      type="checkbox"
                      checked={markSolved}
                      onChange={(e) => setMarkSolved(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-helpdesk-600 focus:ring-helpdesk-500"
                    />
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      Marquer le ticket comme RÉSOLU
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={isSendingReply || !replyContent.trim()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-helpdesk-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-helpdesk-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isSendingReply ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Envoi en cours...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        {markSolved
                          ? "Envoyer et marquer résolu"
                          : "Envoyer la réponse"}
                      </>
                    )}
                  </button>
                </div>
              </form>
            </section>
          </div>

          {/* Right Sidebar: Metadata */}
          <aside className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Détails du ticket
              </h3>
              <dl className="mt-4 space-y-3.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Statut</dt>
                  <dd>
                    <StatusBadge status={ticket.status} />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Priorité</dt>
                  <dd>
                    <PriorityBadge priority={ticket.priority} />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Catégorie</dt>
                  <dd>
                    {ticket.category ? (
                      <CategoryBadge category={ticket.category} />
                    ) : (
                      <span className="text-xs text-slate-400">
                        Triage en attente
                      </span>
                    )}
                  </dd>
                </div>
                <div className="border-t border-slate-100 pt-3">
                  <dt className="text-xs text-slate-500">ID client</dt>
                  <dd className="mt-0.5 break-all font-mono text-xs text-slate-800">
                    {ticket.customerId}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Agent assigné</dt>
                  <dd className="mt-0.5 break-all font-mono text-xs text-slate-800">
                    {ticket.assignedAgentId || "Non assigné"}
                  </dd>
                </div>
                <div className="border-t border-slate-100 pt-3">
                  <dt className="text-xs text-slate-500">Créé le</dt>
                  <dd className="mt-0.5 text-xs font-medium text-slate-800">
                    {formatLocalDateTime(ticket.createdAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Dernière mise à jour</dt>
                  <dd className="mt-0.5 text-xs font-medium text-slate-800">
                    {formatLocalDateTime(ticket.updatedAt)}
                  </dd>
                </div>
              </dl>
            </div>

            {isAgent && (
              <TicketWorkflowActions
                ticket={ticket}
                currentUserId={sub}
                onTicketUpdated={(updated) => setTicket(updated)}
              />
            )}
          </aside>
        </div>
      ) : null}
    </AppShell>
  );
}

export default function TicketDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-helpdesk-600 border-t-transparent" />
        </div>
      }
    >
      <TicketDetailContent />
    </Suspense>
  );
}
