"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Loader2,
  Send,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { ApiError, createTicket } from "@/lib/api";

/** Values are the backend category codes; only the labels are localised. */
const SUGGESTED_CATEGORIES: { value: string; label: string }[] = [
  { value: "ACCOUNT", label: "Compte" },
  { value: "BILLING", label: "Facturation" },
  { value: "TECHNICAL", label: "Technique" },
  { value: "ACCESS", label: "Accès" },
  { value: "GENERAL", label: "Général" },
];

export default function NewTicketPage() {
  const router = useRouter();
  const { sub, isCustomerView, primaryRole } = useAuth();

  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim() || !sub || !isCustomerView) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const created = await createTicket({
        subject: subject.trim(),
        description: description.trim(),
        ...(category.trim() ? { category: category.trim() } : {}),
        customerId: sub,
      });
      router.push(`/tickets/${created.id}?triage=pending`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? `${err.errorLabel} (${err.status}): ${err.message}`
          : "Échec de la création du ticket. Veuillez réessayer."
      );
      setIsSubmitting(false);
    }
  };

  return (
    <AppShell
      title="Nouveau ticket de support"
      subtitle="Décrivez votre problème : notre triage IA le catégorisera et le priorisera"
      actions={
        <Link
          href="/tickets"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour
        </Link>
      }
    >
      {!isCustomerView ? (
        <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            Réservé aux clients
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Les tickets sont ouverts par les clients. Votre rôle actuel est{" "}
            <span className="font-semibold">{primaryRole}</span> — traitez
            plutôt les demandes existantes depuis la file des agents.
          </p>
          <Link
            href="/queue"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-helpdesk-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-helpdesk-700"
          >
            Aller à la file des agents
          </Link>
        </div>
      ) : (
        <div className="mx-auto max-w-2xl">
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-helpdesk-100 bg-helpdesk-50/70 p-4 text-xs text-helpdesk-900 sm:text-sm">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-helpdesk-600" />
            <p>
              La catégorie est facultative — si vous la laissez vide, notre
              pipeline de triage IA asynchrone classera automatiquement votre
              ticket et définira sa priorité peu après l’envoi.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
          >
            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="subject"
                className="block text-sm font-semibold text-slate-800"
              >
                Objet <span className="text-rose-500">*</span>
              </label>
              <input
                id="subject"
                type="text"
                required
                maxLength={200}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="ex. : impossible de réinitialiser mon mot de passe"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-helpdesk-500 focus:outline-none focus:ring-2 focus:ring-helpdesk-500/15"
              />
            </div>

            <div>
              <label
                htmlFor="category"
                className="block text-sm font-semibold text-slate-800"
              >
                Catégorie{" "}
                <span className="font-normal text-slate-400">(facultative)</span>
              </label>
              <select
                id="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-helpdesk-500 focus:outline-none focus:ring-2 focus:ring-helpdesk-500/15"
              >
                <option value="">Détection automatique par le triage IA</option>
                {SUGGESTED_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="description"
                className="block text-sm font-semibold text-slate-800"
              >
                Description <span className="text-rose-500">*</span>
              </label>
              <textarea
                id="description"
                required
                rows={6}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Indiquez les messages d’erreur, les étapes pour reproduire le problème ou les informations de compte utiles..."
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-helpdesk-500 focus:outline-none focus:ring-2 focus:ring-helpdesk-500/15"
              />
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
              <Link
                href="/tickets"
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Annuler
              </Link>
              <button
                type="submit"
                disabled={isSubmitting || !subject.trim() || !description.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-helpdesk-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-helpdesk-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Envoi en cours...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Envoyer le ticket
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
