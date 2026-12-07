"use client";

import React from "react";
import Link from "next/link";
import { Plus, ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAuth } from "@/components/AuthProvider";
import { TicketListView } from "@/components/TicketListView";

export default function MyTicketsPage() {
  const { isCustomerView, primaryRole } = useAuth();

  return (
    <AppShell
      title="Mes tickets"
      subtitle="Suivez vos demandes de support et les mises à jour des conversations"
      actions={
        isCustomerView ? (
          <Link
            href="/tickets/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-helpdesk-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-helpdesk-700 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            Nouveau ticket
          </Link>
        ) : undefined
      }
    >
      {isCustomerView ? (
        <TicketListView mode="customer" />
      ) : (
        <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            Réservé aux clients
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            « Mes tickets » ne contient que les tickets ouverts par un client.
            Votre rôle actuel est{" "}
            <span className="font-semibold">{primaryRole}</span> — traitez les
            demandes depuis la file des agents.
          </p>
          <Link
            href="/queue"
            className="mt-5 inline-flex items-center justify-center rounded-xl bg-helpdesk-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-helpdesk-700"
          >
            Aller à la file des agents
          </Link>
        </div>
      )}
    </AppShell>
  );
}
