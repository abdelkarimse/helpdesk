"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  FileText,
  Loader2,
  Sparkles,
  Square,
  UserCheck,
  Wand2,
} from "lucide-react";
import { ApiError, analyzeTicket, assignTicket, updateTicketStatus } from "@/lib/api";
import { RichAnswer } from "@/components/RichAnswer";
import { formatRelativeTime } from "@/lib/date";
import type { AnswerFormat, Ticket, TicketStatus } from "@/types/helpdesk";

const FORMATS: {
  value: AnswerFormat;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { value: "MARKDOWN", label: "Markdown", icon: FileText },
  { value: "HTML", label: "Visuel", icon: Code2 },
];

const FOCUS_PRESETS = [
  "Pourquoi ce ticket traîne-t-il ?",
  "Rédige une réponse prête à envoyer",
  "Faut-il escalader ce ticket ?",
];

export function TicketAiAnalysis({
  ticket,
  onUseAnswer,
}: {
  ticket: Ticket;
  onUseAnswer?: (text: string) => void;
}) {
  const [focus, setFocus] = useState("");
  const [format, setFormat] = useState<AnswerFormat>("MARKDOWN");
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [analysisFormat, setAnalysisFormat] = useState<AnswerFormat>("MARKDOWN");
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    setAnalysis(null);
    setGeneratedAt(null);
    setError(null);
  }, [ticket.id]);

  const run = async (focusOverride?: string) => {
    if (isLoading) return;
    const requestedFocus = (focusOverride ?? focus).trim();

    setIsLoading(true);
    setError(null);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await analyzeTicket(ticket.id, {
        focus: requestedFocus || null,
        format,
        signal: controller.signal,
      });
      setAnalysis(result.analysis);
      setAnalysisFormat(result.format ?? format);
      setGeneratedAt(result.generatedAt);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(
        err instanceof ApiError
          ? `${err.errorLabel} (${err.status}): ${err.message}`
          : "L’analyse IA est indisponible pour le moment."
      );
    } finally {
      abortRef.current = null;
      setIsLoading(false);
    }
  };

  const cancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsLoading(false);
  };

  const copy = async () => {
    if (!analysis) return;
    try {
      await navigator.clipboard.writeText(analysis);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <section className="rounded-2xl border border-helpdesk-200 bg-gradient-to-br from-helpdesk-50/70 to-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-helpdesk-600 shadow-sm">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Analyse IA du ticket
            </h3>
            <p className="text-xs text-slate-500">
              Croise la conversation, l’historique client et les procédures indexées
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
          {FORMATS.map((item) => {
            const Icon = item.icon;
            const active = format === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => setFormat(item.value)}
                aria-pressed={active}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  active
                    ? "bg-helpdesk-50 text-helpdesk-700 ring-1 ring-helpdesk-200"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={focus}
          onChange={(e) => setFocus(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              run();
            }
          }}
          placeholder="Angle d’analyse (facultatif), ex. : risque de churn"
          className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-helpdesk-500 focus:outline-none focus:ring-2 focus:ring-helpdesk-500/15"
        />
        {isLoading ? (
          <button
            type="button"
            onClick={cancel}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Arrêter
          </button>
        ) : (
          <button
            type="button"
            onClick={() => run()}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-helpdesk-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-helpdesk-700"
          >
            <Wand2 className="h-4 w-4" />
            {analysis ? "Relancer l’analyse" : "Analyser"}
          </button>
        )}
      </div>

      {!analysis && !isLoading && (
        <div className="mt-3 flex flex-wrap gap-2">
          {FOCUS_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => {
                setFocus(preset);
                run(preset);
              }}
              className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-600 transition hover:border-helpdesk-300 hover:text-helpdesk-700"
            >
              {preset}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {isLoading && (
        <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-helpdesk-100 bg-white px-3.5 py-3 text-xs font-medium text-helpdesk-800">
          <Loader2 className="h-4 w-4 animate-spin text-helpdesk-600" />
          Lecture du ticket, de la conversation et des procédures...
        </div>
      )}

      {analysis && !isLoading && (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <RichAnswer content={analysis} format={analysisFormat} />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
            <span>
              Généré {generatedAt ? formatRelativeTime(generatedAt) : "à l’instant"}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={copy}
                className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-800"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copié
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copier la source
                  </>
                )}
              </button>
              {onUseAnswer && (
                <button
                  type="button"
                  onClick={() => onUseAnswer(analysis)}
                  className="font-semibold text-helpdesk-600 hover:text-helpdesk-700"
                >
                  Insérer dans la réponse
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

const STATUS_OPTIONS: { value: TicketStatus; label: string }[] = [
  { value: "OPEN", label: "Ouvert" },
  { value: "IN_PROGRESS", label: "En cours" },
  { value: "SOLVED", label: "Résolu" },
];

export function TicketWorkflowActions({
  ticket,
  currentUserId,
  onTicketUpdated,
}: {
  ticket: Ticket;
  currentUserId: string;
  onTicketUpdated: (ticket: Ticket) => void;
}) {
  const [agentId, setAgentId] = useState(ticket.assignedAgentId ?? "");
  const [pending, setPending] = useState<"status" | "assign" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setAgentId(ticket.assignedAgentId ?? "");
  }, [ticket.assignedAgentId]);

  const describe = (err: unknown, fallback: string) =>
    err instanceof ApiError
      ? `${err.errorLabel} (${err.status}): ${err.message}`
      : fallback;

  const changeStatus = async (status: TicketStatus) => {
    if (status === ticket.status || pending) return;
    setPending("status");
    setError(null);
    try {
      onTicketUpdated(await updateTicketStatus(ticket.id, status));
    } catch (err) {
      setError(describe(err, "Changement de statut impossible."));
    } finally {
      setPending(null);
    }
  };

  const assign = async (target: string) => {
    const trimmed = target.trim();
    if (!trimmed || pending) return;
    setPending("assign");
    setError(null);
    try {
      onTicketUpdated(await assignTicket(ticket.id, trimmed));
    } catch (err) {
      setError(describe(err, "Assignation impossible."));
    } finally {
      setPending(null);
    }
  };

  const isMine = Boolean(
    currentUserId && ticket.assignedAgentId === currentUserId
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
        Actions agent
      </h3>

      {error && (
        <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800">
          {error}
        </p>
      )}

      <div className="mt-4">
        <p className="text-xs font-semibold text-slate-700">Statut</p>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {STATUS_OPTIONS.map((option) => {
            const active = ticket.status === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => changeStatus(option.value)}
                disabled={pending !== null}
                aria-pressed={active}
                className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition disabled:opacity-50 ${
                  active
                    ? "border-helpdesk-300 bg-helpdesk-50 text-helpdesk-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {pending === "status" && active ? (
                  <Loader2 className="mx-auto h-3.5 w-3.5 animate-spin" />
                ) : (
                  option.label
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-5 border-t border-slate-100 pt-4">
        <p className="text-xs font-semibold text-slate-700">Agent assigné</p>
        <div className="mt-2 flex gap-1.5">
          <input
            type="text"
            value={agentId}
            onChange={(e) => setAgentId(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                assign(agentId);
              }
            }}
            placeholder="Identifiant de l’agent"
            className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-helpdesk-500 focus:outline-none focus:ring-2 focus:ring-helpdesk-500/15"
          />
          <button
            type="button"
            onClick={() => assign(agentId)}
            disabled={pending !== null || !agentId.trim()}
            className="shrink-0 rounded-lg bg-helpdesk-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-helpdesk-700 disabled:opacity-50"
          >
            {pending === "assign" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              "Assigner"
            )}
          </button>
        </div>

        {currentUserId && !isMine && (
          <button
            type="button"
            onClick={() => assign(currentUserId)}
            disabled={pending !== null}
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <UserCheck className="h-3.5 w-3.5" />
            Me l’attribuer
          </button>
        )}
        {isMine && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
            <Check className="h-3.5 w-3.5" />
            Ce ticket vous est assigné
          </p>
        )}
      </div>
    </div>
  );
}
