"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  Inbox,
  LayoutList,
  LogIn,
  LogOut,
  Menu,
  PlusCircle,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { RoleBadge } from "@/components/StatusBadges";
import { AiAssistantPanel } from "@/components/AiAssistantPanel";
import type { Role } from "@/types/helpdesk";

interface AppShellProps {
  title: string;
  subtitle?: string;
  requiredRoles?: Role[];
  actions?: React.ReactNode;
  children: React.ReactNode;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  visible: boolean;
}

export function AppShell({
  title,
  subtitle,
  requiredRoles,
  actions,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const {
    isLoading,
    isAuthenticated,
    displayName,
    email,
    sub,
    roles,
    primaryRole,
    isAgent,
    isAdmin,
    isCustomerView,
    login,
    logout,
  } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);

  const navItems: NavItem[] = [
    {
      href: "/tickets",
      label: "Mes tickets",
      icon: LayoutList,
      visible: isCustomerView,
    },
    {
      href: "/tickets/new",
      label: "Nouveau ticket",
      icon: PlusCircle,
      visible: isCustomerView,
    },
    {
      href: "/queue",
      label: "File des agents",
      icon: Inbox,
      visible: isAgent,
    },
    {
      href: "/assistant",
      label: "Assistant IA",
      icon: Sparkles,
      visible: isAgent,
    },
    {
      href: "/knowledge",
      label: "Base de connaissances",
      icon: BookOpen,
      visible: isAdmin,
    },
    {
      href: "/admin",
      label: "Tableau de bord admin",
      icon: BarChart3,
      visible: isAdmin,
    },
  ].filter((item) => item.visible);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-helpdesk-600 border-t-transparent" />
          <p className="text-sm font-medium text-slate-600">
            Vérification de votre session...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element -- static brand mark */}
          <img
            src="/helpdesk.png"
            alt=""
            width={96}
            height={96}
            className="mx-auto mb-4 h-14 w-14 object-contain"
          />
          <h1 className="text-xl font-bold text-slate-900">Smart Helpdesk</h1>
          <p className="mt-2 text-sm text-slate-600">
            Connectez-vous pour accéder aux tickets de support, au triage IA
            et aux outils de connaissances.
          </p>
          <button
            type="button"
            onClick={() => login()}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-helpdesk-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-helpdesk-700"
          >
            <LogIn className="h-4 w-4" />
            Se connecter
          </button>
        </div>
      </div>
    );
  }

  const hasRequiredRole =
    !requiredRoles ||
    requiredRoles.length === 0 ||
    requiredRoles.some((r) => roles.includes(r));

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-helpdesk-900 text-slate-100">
      <div>
        <div className="flex items-center gap-2.5 border-b border-helpdesk-800 px-5 py-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- static brand mark */}
          <img
            src="/helpdesk.png"
            alt=""
            width={72}
            height={72}
            className="h-9 w-9 rounded-xl bg-white object-contain p-0.5"
          />
          <div>
            <p className="text-sm font-bold tracking-tight text-white">
              Smart Helpdesk
            </p>
            <p className="text-[11px] font-medium text-slate-400">
              Support propulsé par l’IA
            </p>
          </div>
        </div>

        <nav className="space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/tickets" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-helpdesk-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-helpdesk-800 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-helpdesk-800 p-4">
        <div className="rounded-xl bg-helpdesk-800/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-semibold text-white">
              {displayName}
            </p>
            <RoleBadge role={primaryRole} />
          </div>
          {email && (
            <p className="mt-0.5 truncate text-xs text-slate-400">{email}</p>
          )}
          <p className="mt-1 truncate font-mono text-[10px] text-slate-500">
            sub: {sub}
          </p>
          <button
            type="button"
            onClick={() => logout()}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-helpdesk-700 bg-helpdesk-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-helpdesk-700 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Se déconnecter
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{SidebarContent}</aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-helpdesk-950/50 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw]">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-400 hover:bg-helpdesk-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
                aria-label="Ouvrir la navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  {title}
                </h1>
                {subtitle && (
                  <p className="truncate text-xs text-slate-500 sm:text-sm">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              {actions}
              {isAgent && pathname !== "/assistant" && (
                <button
                  type="button"
                  onClick={() => setAssistantOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-helpdesk-200 bg-helpdesk-50 px-3 py-2 text-xs font-semibold text-helpdesk-700 transition hover:bg-helpdesk-100 sm:text-sm"
                >
                  <Sparkles className="h-4 w-4" />
                  <span className="hidden sm:inline">Assistant IA</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {roles.length === 0 && (
            <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold">
                Aucun rôle helpdesk trouvé dans votre jeton d’accès
              </p>
              <p className="mt-1 text-xs text-amber-800">
                Votre jeton Keycloak ne contient ni{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                  CUSTOMER
                </code>
                , ni{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                  AGENT
                </code>
                , ni{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                  ADMIN
                </code>{" "}
                sous{" "}
                <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                  realm_access.roles
                </code>
                . L’interface se rabat sur la vue Client. Attribuez un rôle
                dans la console d’administration Keycloak (
                <span className="font-mono">:8180</span>), puis déconnectez-vous
                et reconnectez-vous pour l’actualiser.
              </p>
            </div>
          )}

          {hasRequiredRole ? (
            children
          ) : (
            <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <h2 className="text-base font-bold text-slate-900">
                Accès restreint
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Cet écran requiert les droits{" "}
                <span className="font-semibold">
                  {requiredRoles?.join(" ou ")}
                </span>
                . Votre rôle actuel est{" "}
                <span className="font-semibold">{primaryRole}</span>.
              </p>
              <Link
                href={isCustomerView ? "/tickets" : "/queue"}
                className="mt-5 inline-flex items-center justify-center rounded-xl bg-helpdesk-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-helpdesk-700"
              >
                {isCustomerView ? "Aller à Mes tickets" : "Aller à la file des agents"}
              </Link>
            </div>
          )}
        </main>
      </div>

      {/* Slide-over AI Assistant Drawer for Agents/Admins */}
      {isAgent && assistantOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-helpdesk-950/40 backdrop-blur-sm"
            onClick={() => setAssistantOpen(false)}
          />
          <div className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Assistant rapide
              </span>
              <button
                type="button"
                onClick={() => setAssistantOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1">
              <AiAssistantPanel compact />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
