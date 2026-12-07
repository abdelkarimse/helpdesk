"use client";

import React from "react";
import { AppShell } from "@/components/AppShell";
import { AiAssistantPanel } from "@/components/AiAssistantPanel";

export default function AssistantPage() {
  return (
    <AppShell
      title="Assistant IA"
      subtitle="Posez des questions fondées sur la base de connaissances (RAG)"
      requiredRoles={["AGENT", "ADMIN"]}
    >
      <div className="mx-auto h-[calc(100vh-11rem)]  overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <AiAssistantPanel />
      </div>
    </AppShell>
  );
}
