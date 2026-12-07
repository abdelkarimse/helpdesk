"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { getUserManager } from "@/lib/auth";
import { extractRolesFromAccessToken } from "@/lib/jwt";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const completeLogin = async () => {
      try {
        const manager = getUserManager();
        const user = await manager.signinRedirectCallback();
        const roles = extractRolesFromAccessToken(user.access_token);
        const isAgent = roles.includes("AGENT") || roles.includes("ADMIN");
        router.replace(isAgent ? "/queue" : "/tickets");
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Impossible de finaliser la connexion Keycloak."
        );
      }
    };

    completeLogin();
  }, [router]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            Échec de l’authentification
          </h1>
          <p className="mt-2 text-sm text-slate-600">{error}</p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-helpdesk-600 px-4 py-2 text-sm font-semibold text-white hover:bg-helpdesk-700"
          >
            Retour à la connexion
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-3">
        <div className="h-9 w-9 animate-spin rounded-full border-2 border-helpdesk-600 border-t-transparent" />
        <p className="text-sm font-medium text-slate-600">
          Finalisation de la connexion Keycloak...
        </p>
      </div>
    </div>
  );
}
