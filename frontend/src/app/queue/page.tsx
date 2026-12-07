"use client";

import React from "react";
import { AppShell } from "@/components/AppShell";
import { TicketListView } from "@/components/TicketListView";

export default function AgentQueuePage() {
  return (
    <AppShell
      title="Espace de travail agent"
      subtitle="Choisissez une file de travail, puis filtrez — les tickets sans réponse d’abord"
      requiredRoles={["AGENT", "ADMIN"]}
    >
      <TicketListView mode="agent" />
    </AppShell>
  );
}
