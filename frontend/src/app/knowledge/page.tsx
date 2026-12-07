"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Boxes,
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  Loader2,
  RefreshCw,
  RotateCw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { DocumentStatusBadge } from "@/components/StatusBadges";
import {
  ApiError,
  deleteDocument,
  getKnowledgeBaseStats,
  listDocuments,
  reindexDocument,
  uploadDocument,
} from "@/lib/api";
import { formatLocalDateTime, formatRelativeTime } from "@/lib/date";
import type {
  DocumentStatus,
  KnowledgeBaseStats,
  KnowledgeDocument,
} from "@/types/helpdesk";

type StatusFilter = DocumentStatus | "ALL";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "ALL", label: "Tous" },
  { value: "INDEXED", label: "Indexés" },
  { value: "UPLOADED", label: "En attente" },
  { value: "FAILED", label: "En échec" },
];

function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
}: {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "neutral" | "positive" | "warning" | "critical";
}) {
  const tones = {
    neutral: "bg-slate-100 text-slate-500",
    positive: "bg-emerald-50 text-emerald-600",
    warning: "bg-amber-50 text-amber-600",
    critical: "bg-rose-50 text-rose-600",
  } as const;

  return (
    <div className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="mt-1.5 text-xl font-bold tabular-nums text-slate-900">
          {value}
        </p>
        {hint && <p className="mt-0.5 truncate text-[11px] text-slate-500">{hint}</p>}
      </div>
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}
      >
        <Icon className="h-4 w-4" />
      </span>
    </div>
  );
}

export default function KnowledgeBasePage() {
  const { sub } = useAuth();

  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [stats, setStats] = useState<KnowledgeBaseStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiError | Error | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [busyDocumentId, setBusyDocumentId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true);
    setError(null);

    const [documentResult, statsResult] = await Promise.allSettled([
      listDocuments(),
      getKnowledgeBaseStats(),
    ]);

    if (documentResult.status === "fulfilled") {
      setDocuments(
        Array.isArray(documentResult.value) ? documentResult.value : []
      );
    } else {
      const reason = documentResult.reason;
      setError(
        reason instanceof Error
          ? reason
          : new Error("Échec du chargement des documents.")
      );
    }

    if (statsResult.status === "fulfilled") {
      setStats(statsResult.value);
    }

    if (!silent) setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchAll(false);
  }, [fetchAll]);

  // ai-service reports INDEXED or FAILED back asynchronously, so keep polling
  // while at least one document is still waiting for that callback.
  const pendingCount = useMemo(
    () => documents.filter((d) => d.status === "UPLOADED").length,
    [documents]
  );

  useEffect(() => {
    if (pendingCount === 0) return;
    const timer = setTimeout(() => {
      fetchAll(true);
    }, 3500);
    return () => clearTimeout(timer);
  }, [pendingCount, documents, fetchAll]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setIsUploading(true);
    setUploadError(null);
    setUploadSuccess(null);

    try {
      const created = await uploadDocument(selectedFile, {
        title: title.trim() || undefined,
        uploadedBy: sub || undefined,
      });
      setDocuments((prev) => [created, ...prev]);
      setUploadSuccess(
        `« ${created.title} » a été importé. L’indexation démarre en arrière-plan.`
      );
      setSelectedFile(null);
      setTitle("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      setUploadError(
        err instanceof ApiError
          ? `${err.errorLabel} (${err.status}): ${err.message}`
          : "Échec de l’import du document."
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleReindex = async (doc: KnowledgeDocument) => {
    setBusyDocumentId(doc.id);
    setActionError(null);
    try {
      const updated = await reindexDocument(doc.id);
      setDocuments((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? `Réindexation impossible: ${err.message}`
          : "Réindexation impossible."
      );
    } finally {
      setBusyDocumentId(null);
    }
  };

  const handleDelete = async (doc: KnowledgeDocument) => {
    const confirmed = window.confirm(
      `Supprimer « ${doc.title} » ? Le fichier et ses extraits indexés seront retirés de la base de connaissances.`
    );
    if (!confirmed) return;

    setBusyDocumentId(doc.id);
    setActionError(null);
    try {
      await deleteDocument(doc.id);
      setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
      fetchAll(true);
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? `Suppression impossible: ${err.message}`
          : "Suppression impossible."
      );
    } finally {
      setBusyDocumentId(null);
    }
  };

  const filteredDocuments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      if (statusFilter !== "ALL" && doc.status !== statusFilter) return false;
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.fileName.toLowerCase().includes(q) ||
        (doc.status || "").toLowerCase().includes(q) ||
        doc.uploadedBy.toLowerCase().includes(q)
      );
    });
  }, [documents, search, statusFilter]);

  const failedCount = stats?.byStatus?.FAILED ?? 0;

  return (
    <AppShell
      title="Base de connaissances"
      subtitle="Importez procédures et documentation, puis suivez leur indexation vectorielle"
      requiredRoles={["ADMIN"]}
      actions={
        <button
          type="button"
          onClick={() => fetchAll(false)}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:text-sm"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
          />
          Actualiser
        </button>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile
            label="Documents"
            value={stats?.total ?? documents.length}
            hint="Importés dans la base"
            icon={BookOpen}
          />
          <StatTile
            label="Extraits interrogeables"
            value={stats?.indexedChunks ?? 0}
            hint={
              stats?.lastIndexedAt
                ? `Dernière indexation ${formatRelativeTime(stats.lastIndexedAt)}`
                : "Aucune indexation terminée"
            }
            icon={Boxes}
            tone="positive"
          />
          <StatTile
            label="En attente d’indexation"
            value={stats?.byStatus?.UPLOADED ?? pendingCount}
            hint="Traités par ai-service en arrière-plan"
            icon={Clock}
            tone={pendingCount > 0 ? "warning" : "neutral"}
          />
          <StatTile
            label="Échecs d’indexation"
            value={failedCount}
            hint={
              failedCount > 0
                ? "Corrigez la source puis relancez"
                : "Aucun document en échec"
            }
            icon={AlertTriangle}
            tone={failedCount > 0 ? "critical" : "neutral"}
          />
        </div>

        {stats && stats.failed.length > 0 && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-rose-900">
              <AlertTriangle className="h-4 w-4 text-rose-600" />
              {stats.failed.length} document
              {stats.failed.length === 1 ? "" : "s"} n’
              {stats.failed.length === 1 ? "a" : "ont"} pas pu être indexé
              {stats.failed.length === 1 ? "" : "s"}
            </div>
            <ul className="mt-2 space-y-1.5">
              {stats.failed.slice(0, 5).map((doc) => (
                <li key={doc.id} className="text-xs text-rose-800">
                  <span className="font-mono font-semibold">#{doc.id}</span>{" "}
                  {doc.title}
                  {doc.indexError && (
                    <span className="text-rose-700"> — {doc.indexError}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-1">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-helpdesk-50 text-helpdesk-600">
                <Upload className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Importer un document
                </h2>
                <p className="text-xs text-slate-500">
                  Extrait, découpé puis indexé dans Qdrant
                </p>
              </div>
            </div>

            <form onSubmit={handleUpload} className="mt-5 space-y-4">
              {uploadError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  {uploadError}
                </div>
              )}
              {uploadSuccess && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                  {uploadSuccess}
                </div>
              )}

              <div>
                <label
                  htmlFor="doc-title"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Titre{" "}
                  <span className="font-normal text-slate-400">
                    (facultatif, le nom du fichier par défaut)
                  </span>
                </label>
                <input
                  id="doc-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="ex. : procédure de réinitialisation du mot de passe"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-helpdesk-500 focus:outline-none focus:ring-2 focus:ring-helpdesk-500/15"
                />
              </div>

              <div>
                <label
                  htmlFor="doc-file"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Fichier <span className="text-rose-500">*</span>
                </label>
                <label
                  htmlFor="doc-file"
                  className="mt-1.5 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center transition hover:border-helpdesk-300 hover:bg-helpdesk-50/40"
                >
                  <FileText className="h-7 w-7 text-slate-400" />
                  <span className="mt-2 text-xs font-semibold text-slate-700">
                    {selectedFile
                      ? selectedFile.name
                      : "Choisissez un fichier à importer"}
                  </span>
                  <span className="mt-0.5 text-[11px] text-slate-400">
                    {selectedFile
                      ? `${(selectedFile.size / 1024).toFixed(1)} KB`
                      : "PDF, Markdown, TXT ou DOCX"}
                  </span>
                  <input
                    ref={fileInputRef}
                    id="doc-file"
                    type="file"
                    required
                    onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                    className="sr-only"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={!selectedFile || isUploading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-helpdesk-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-helpdesk-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Import en cours...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    Importer et indexer
                  </>
                )}
              </button>
            </form>
          </section>

          <section className="space-y-4 lg:col-span-2">
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filtrer par titre, fichier, statut ou auteur..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-helpdesk-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-helpdesk-500/15"
                  />
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  {pendingCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-700">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Indexation en cours
                    </span>
                  )}
                  <span className="font-medium">
                    {filteredDocuments.length} document
                    {filteredDocuments.length === 1 ? "" : "s"}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {STATUS_FILTERS.map((filter) => {
                  const active = statusFilter === filter.value;
                  const count =
                    filter.value === "ALL"
                      ? documents.length
                      : documents.filter((d) => d.status === filter.value).length;
                  return (
                    <button
                      key={filter.value}
                      type="button"
                      onClick={() => setStatusFilter(filter.value)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                        active
                          ? "border-helpdesk-300 bg-helpdesk-50 text-helpdesk-700"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {filter.label}
                      <span className="font-mono text-[10px] text-slate-400">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div>
                  <p className="font-semibold">
                    {error instanceof ApiError
                      ? `${error.errorLabel} (${error.status})`
                      : "Impossible de charger les documents"}
                  </p>
                  <p className="mt-0.5 text-xs text-rose-800">{error.message}</p>
                </div>
              </div>
            )}

            {actionError && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                {actionError}
              </div>
            )}

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {isLoading && documents.length === 0 ? (
                <div className="divide-y divide-slate-100">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="animate-pulse p-5">
                      <div className="h-4 w-1/3 rounded bg-slate-200" />
                      <div className="mt-2 h-3 w-1/2 rounded bg-slate-100" />
                    </div>
                  ))}
                </div>
              ) : filteredDocuments.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                    <BookOpen className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    {documents.length === 0
                      ? "Aucun document importé pour le moment"
                      : "Aucun document ne correspond à votre filtre"}
                  </p>
                  <p className="mt-1 max-w-sm text-xs text-slate-500">
                    Importez une procédure ou une FAQ à gauche pour fonder les
                    réponses de l’assistant IA.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {filteredDocuments.map((doc) => {
                    const busy = busyDocumentId === doc.id;
                    return (
                      <li key={doc.id} className="px-5 py-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-slate-400">
                                #{doc.id}
                              </span>
                              <h3 className="truncate text-sm font-semibold text-slate-900">
                                {doc.title}
                              </h3>
                              <DocumentStatusBadge
                                status={doc.status}
                                chunkCount={doc.chunkCount}
                              />
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                              <span className="font-mono">{doc.fileName}</span>
                              <span>•</span>
                              <span>{doc.contentType}</span>
                              <span>•</span>
                              <span>par {doc.uploadedBy}</span>
                              {doc.status === "INDEXED" && doc.indexedAt && (
                                <>
                                  <span>•</span>
                                  <span className="inline-flex items-center gap-1 text-emerald-700">
                                    <CheckCircle2 className="h-3 w-3" />
                                    Indexé {formatRelativeTime(doc.indexedAt)}
                                  </span>
                                </>
                              )}
                              {doc.status === "INDEXED" &&
                                typeof doc.chunkCount === "number" && (
                                  <>
                                    <span>•</span>
                                    <span className="inline-flex items-center gap-1">
                                      <Layers className="h-3 w-3 text-slate-400" />
                                      {doc.chunkCount} extraits
                                    </span>
                                  </>
                                )}
                            </div>

                            {doc.status === "FAILED" && doc.indexError && (
                              <p className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-mono text-[11px] leading-relaxed text-rose-800">
                                {doc.indexError}
                              </p>
                            )}
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <div className="hidden text-right text-xs text-slate-400 sm:block">
                              <p title={formatLocalDateTime(doc.createdAt)}>
                                {formatRelativeTime(doc.createdAt)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleReindex(doc)}
                              disabled={busy || doc.status === "UPLOADED"}
                              title="Relancer l’extraction et l’indexation"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {busy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <RotateCw className="h-3.5 w-3.5" />
                              )}
                              Réindexer
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(doc)}
                              disabled={busy}
                              title="Supprimer le document et ses extraits"
                              className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
