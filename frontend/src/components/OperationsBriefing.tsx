"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Boxes,
  Check,
  Clock,
  Code2,
  Copy,
  FileText,
  Flame,
  Gauge,
  Inbox,
  Loader2,
  RefreshCw,
  Sparkles,
  Square,
  Timer,
  UserX,
} from "lucide-react";
import {
  ApiError,
  getKnowledgeBaseStats,
  getOperationsBriefing,
  getTicketOverview,
} from "@/lib/api";
import { RichAnswer } from "@/components/RichAnswer";
import { PriorityBadge, StatusBadge } from "@/components/StatusBadges";
import { formatRelativeTime } from "@/lib/date";
import type {
  AnswerFormat,
  KnowledgeBaseStats,
  TicketOverview,
} from "@/types/helpdesk";

const FORMATS: {
  value: AnswerFormat;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { value: "MARKDOWN", label: "Markdown", icon: FileText },
  { value: "HTML", label: "Visuel", icon: Code2 },
];

type Tone = "neutral" | "info" | "warning" | "positive" | "critical";

const TONE_ICON: Record<Tone, string> = {
  neutral: "bg-slate-100 text-slate-500",
  info: "bg-blue-50 text-blue-600",
  warning: "bg-amber-50 text-amber-600",
  positive: "bg-emerald-50 text-emerald-600",
  critical: "bg-rose-50 text-rose-600",
};

const TONE_VALUE: Record<Tone, string> = {
  neutral: "text-slate-900",
  info: "text-blue-700",
  warning: "text-amber-700",
  positive: "text-emerald-700",
  critical: "text-rose-700",
};

function Tile({
  label,
  value,
  hint,
  tone = "neutral",
  icon: Icon,
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: Tone;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${TONE_ICON[tone]}`}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className={`mt-2 text-2xl font-bold tabular-nums ${TONE_VALUE[tone]}`}>
        {value}
      </p>
      {hint && <p className="mt-1 text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

function formatHours(hours: number | null | undefined): string {
  if (hours === null || hours === undefined) return "—";
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  if (hours < 48) return `${hours.toFixed(1)} h`;
  return `${(hours / 24).toFixed(1)} j`;
}

export function OperationsOverview({
  staleThresholdHours = 24,
}: {
  staleThresholdHours?: number;
}) {
  const [overview, setOverview] = useState<TicketOverview | null>(null);
  const [knowledge, setKnowledge] = useState<KnowledgeBaseStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    const [overviewResult, knowledgeResult] = await Promise.allSettled([
      getTicketOverview(staleThresholdHours, 5),
      getKnowledgeBaseStats(),
    ]);

    if (overviewResult.status === "fulfilled") {
      setOverview(overviewResult.value);
    } else {
      const reason = overviewResult.reason;
      setError(
        reason instanceof ApiError
          ? `${reason.errorLabel} (${reason.status}): ${reason.message}`
          : "Les indicateurs serveur sont indisponibles."
      );
    }

    if (knowledgeResult.status === "fulfilled") {
      setKnowledge(knowledgeResult.value);
    }

    setIsLoading(false);
  }, [staleThresholdHours]);

  useEffect(() => {
    load();
  }, [load]);

  if (isLoading && !overview) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div
            key={n}
            className="h-[104px] animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
          >
            <div className="h-3 w-2/3 rounded bg-slate-100" />
            <div className="mt-4 h-6 w-1/3 rounded bg-slate-200" />
          </div>
        ))}
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p className="font-semibold">Indicateurs serveur indisponibles</p>
          <p className="mt-0.5 text-xs text-amber-800">{error}</p>
        </div>
      </div>
    );
  }

  const unresolved = overview.open + overview.inProgress;
  const failedDocuments = knowledge?.byStatus?.FAILED ?? 0;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Indicateurs consolidés
          </h2>
          <p className="text-xs text-slate-500">
            Agrégés par ticket-service et document-service, calculés{" "}
            {formatRelativeTime(overview.generatedAt)}
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
          Recalculer
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Tile
          label="Backlog non résolu"
          value={unresolved}
          hint={`${overview.open} ouverts · ${overview.inProgress} en cours`}
          tone="info"
          icon={Inbox}
        />
        <Tile
          label="Non assignés"
          value={overview.unassigned}
          hint="Aucun agent propriétaire"
          tone={overview.unassigned > 0 ? "warning" : "positive"}
          icon={UserX}
        />
        <Tile
          label="Haute priorité"
          value={overview.highPriorityBacklog}
          hint="Non résolus en priorité HAUTE"
          tone={overview.highPriorityBacklog > 0 ? "critical" : "positive"}
          icon={Flame}
        />
        <Tile
          label={`En retard (> ${overview.staleThresholdHours} h)`}
          value={overview.staleBacklog}
          hint="Non résolus et trop anciens"
          tone={overview.staleBacklog > 0 ? "critical" : "positive"}
          icon={Timer}
        />
        <Tile
          label="Taux de résolution"
          value={`${overview.resolutionRate}%`}
          hint={`${overview.solved} résolus sur ${overview.total}`}
          tone="positive"
          icon={Gauge}
        />
        <Tile
          label="Résolution moyenne"
          value={formatHours(overview.averageResolutionHours)}
          hint="Création → dernière mise à jour"
          tone="neutral"
          icon={Clock}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h3 className="text-sm font-bold text-slate-900">
            Tickets les plus anciens encore ouverts
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Classés par date de création, les plus urgents à traiter en premier
          </p>

          {overview.oldestUnresolved.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              Aucun ticket non résolu. La file est vide.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {overview.oldestUnresolved.map((ticket) => (
                <li key={ticket.id} className="py-2.5">
                  <Link
                    href={`/tickets/${ticket.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg px-1 py-1 transition hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-400">
                        #{ticket.id}
                      </span>
                      <span className="truncate text-sm font-medium text-slate-800">
                        {ticket.subject}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <PriorityBadge priority={ticket.priority} />
                      <StatusBadge status={ticket.status} />
                      <span className="text-[11px] tabular-nums text-slate-400">
                        {ticket.ageHours} h
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">
            Santé de la base de connaissances
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Ce que l’assistant peut réellement citer
          </p>

          {!knowledge ? (
            <p className="py-6 text-center text-xs text-slate-500">
              document-service est injoignable.
            </p>
          ) : (
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs text-slate-500">Documents</dt>
                <dd className="font-semibold tabular-nums text-slate-900">
                  {knowledge.total}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <Boxes className="h-3.5 w-3.5 text-slate-400" />
                  Extraits interrogeables
                </dt>
                <dd className="font-semibold tabular-nums text-emerald-700">
                  {knowledge.indexedChunks}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs text-slate-500">En attente</dt>
                <dd className="font-semibold tabular-nums text-amber-700">
                  {knowledge.byStatus?.UPLOADED ?? 0}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-xs text-slate-500">En échec</dt>
                <dd
                  className={`font-semibold tabular-nums ${
                    failedDocuments > 0 ? "text-rose-700" : "text-slate-900"
                  }`}
                >
                  {failedDocuments}
                </dd>
              </div>
              <div className="border-t border-slate-100 pt-3">
                <dt className="text-xs text-slate-500">Dernière indexation</dt>
                <dd className="mt-0.5 text-xs font-medium text-slate-800">
                  {knowledge.lastIndexedAt
                    ? formatRelativeTime(knowledge.lastIndexedAt)
                    : "Aucune"}
                </dd>
              </div>
              {failedDocuments > 0 && (
                <Link
                  href="/knowledge"
                  className="mt-2 inline-flex w-full items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100"
                >
                  Corriger les documents en échec
                </Link>
              )}
            </dl>
          )}
        </div>
      </div>
    </section>
  );
}

export function OperationsBriefingCard({
  staleThresholdHours = 24,
}: {
  staleThresholdHours?: number;
}) {
  const [format, setFormat] = useState<AnswerFormat>("MARKDOWN");
  const [focus, setFocus] = useState("");
  const [briefing, setBriefing] = useState<string | null>(null);
  const [briefingFormat, setBriefingFormat] = useState<AnswerFormat>("MARKDOWN");
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const run = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setError(null);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await getOperationsBriefing({
        focus: focus.trim() || undefined,
        staleThresholdHours,
        format,
        signal: controller.signal,
      });
      setBriefing(result.briefing);
      setBriefingFormat(result.format ?? format);
      setGeneratedAt(result.generatedAt);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(
        err instanceof ApiError
          ? `${err.errorLabel} (${err.status}): ${err.message}`
          : "Le briefing IA est indisponible pour le moment."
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
    if (!briefing) return;
    try {
      await navigator.clipboard.writeText(briefing);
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
            <h2 className="text-sm font-bold text-slate-900">
              Briefing opérationnel IA
            </h2>
            <p className="text-xs text-slate-500">
              L’assistant interroge la file, les points chauds et la base de
              connaissances, puis rédige la synthèse de prise de poste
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
          placeholder="Point d’attention (facultatif), ex. : facturation"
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
            onClick={run}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-helpdesk-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-helpdesk-700"
          >
            <Sparkles className="h-4 w-4" />
            {briefing ? "Régénérer" : "Générer le briefing"}
          </button>
        )}
      </div>

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {isLoading && (
        <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-helpdesk-100 bg-white px-3.5 py-3 text-xs font-medium text-helpdesk-800">
          <Loader2 className="h-4 w-4 animate-spin text-helpdesk-600" />
          Lecture des indicateurs, des points chauds et de la base de
          connaissances...
        </div>
      )}

      {briefing && !isLoading && (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <RichAnswer content={briefing} format={briefingFormat} />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-400">
            <span>
              Généré {generatedAt ? formatRelativeTime(generatedAt) : "à l’instant"}
            </span>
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
          </div>
        </div>
      )}
    </section>
  );
}
