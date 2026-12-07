"use client";

import React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Flame,
  Loader2,
  Minus,
  Shield,
  Tag,
  UserCheck,
  User as UserIcon,
} from "lucide-react";
import type { DocumentStatus, TicketPriority, TicketStatus } from "@/types/helpdesk";

export function StatusBadge({ status }: { status: TicketStatus | string }) {
  switch (status) {
    case "OPEN":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 ring-1 ring-inset ring-blue-600/20">
          <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
          Ouvert
        </span>
      );
    case "IN_PROGRESS":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/20">
          <Clock className="h-3 w-3" />
          En cours
        </span>
      );
    case "SOLVED":
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
          <CheckCircle2 className="h-3 w-3" />
          Résolu
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
          {status}
        </span>
      );
  }
}

export function PriorityBadge({
  priority,
}: {
  priority: TicketPriority | string | null | undefined;
}) {
  if (!priority) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-500">
        Triage en attente
      </span>
    );
  }

  switch (priority) {
    case "HIGH":
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20">
          <Flame className="h-3 w-3" />
          Haute
        </span>
      );
    case "MEDIUM":
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/20">
          <AlertCircle className="h-3 w-3" />
          Moyenne
        </span>
      );
    case "LOW":
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-inset ring-slate-500/15">
          <Minus className="h-3 w-3" />
          Basse
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
          {priority}
        </span>
      );
  }
}

export function CategoryBadge({
  category,
}: {
  category: string | null | undefined;
}) {
  if (!category) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700 ring-1 ring-inset ring-slate-200">
      <Tag className="h-3 w-3 text-slate-400" />
      {category}
    </span>
  );
}

/** Role codes come from Keycloak; only the visible label is localised. */
const ROLE_LABELS: Record<string, string> = {
  ADMIN: "ADMIN",
  AGENT: "AGENT",
  CUSTOMER: "CLIENT",
};

export function RoleBadge({ role }: { role: string }) {
  const upper = role.toUpperCase();
  if (upper === "ADMIN") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-700 ring-1 ring-inset ring-purple-600/20">
        <Shield className="h-3 w-3" />
        ADMIN
      </span>
    );
  }
  if (upper === "AGENT") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-helpdesk-50 px-2 py-0.5 text-[11px] font-semibold text-helpdesk-700 ring-1 ring-inset ring-helpdesk-600/20">
        <UserCheck className="h-3 w-3" />
        AGENT
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-inset ring-slate-300/60">
      <UserIcon className="h-3 w-3" />
      {ROLE_LABELS[upper] || upper || "CLIENT"}
    </span>
  );
}

/** Status codes come from document-service; only the label is localised. */
const DOCUMENT_STATUS_LABELS: Record<string, string> = {
  UPLOADED: "En attente d’indexation",
  INDEXED: "Indexé",
  FAILED: "Échec d’indexation",
};

export function documentStatusLabel(status: string): string {
  return DOCUMENT_STATUS_LABELS[status?.toUpperCase()] ?? status;
}

export function DocumentStatusBadge({
  status,
  chunkCount,
}: {
  status: DocumentStatus | string;
  chunkCount?: number | null;
}) {
  const upper = (status || "").toUpperCase();

  if (upper === "UPLOADED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/20">
        <Loader2 className="h-3 w-3 animate-spin" />
        {documentStatusLabel(upper)}
      </span>
    );
  }

  if (upper === "INDEXED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20">
        <CheckCircle2 className="h-3 w-3" />
        {documentStatusLabel(upper)}
        {typeof chunkCount === "number" && chunkCount > 0 && (
          <span className="font-mono text-[10px] font-medium text-emerald-600">
            {chunkCount} extraits
          </span>
        )}
      </span>
    );
  }

  if (upper === "FAILED") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20">
        <AlertCircle className="h-3 w-3" />
        {documentStatusLabel(upper)}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
      {documentStatusLabel(upper || "—")}
    </span>
  );
}
