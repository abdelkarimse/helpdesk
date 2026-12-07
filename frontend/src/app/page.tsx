"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  LayoutDashboard,
  LogIn,
  Menu,
  Shield,
  Sparkles,
  Ticket,
  Timer,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

const NAV_LINKS = [
  { href: "#features", label: "Fonctionnalités" },
  { href: "#how", label: "Comment ça marche" },
  { href: "#roles", label: "Rôles" },
];

const FEATURES = [
  {
    icon: Sparkles,
    title: "Triage IA automatique",
    body: "Chaque nouveau ticket est publié dans RabbitMQ et repris par le service IA, qui définit une catégorie, une priorité et rédige une réponse suggérée avant même qu’un agent ne l’ouvre.",
  },
  {
    icon: BookOpen,
    title: "Réponses fondées sur vos documents",
    body: "Importez votre documentation une seule fois. L’assistant s’y réfère pour répondre, afin que les réponses reflètent ce que votre équipe a réellement publié.",
  },
  {
    icon: Timer,
    title: "Plus rien ne passe à la trappe",
    body: "Les files de travail font remonter les tickets sans première réponse, les conversations où le client a parlé en dernier et le backlog trié par ancienneté.",
  },
  {
    icon: LayoutDashboard,
    title: "Visibilité opérationnelle",
    body: "Première réponse médiane, taux de résolution, couverture du triage et activité par agent — calculés en direct depuis le flux de tickets.",
  },
];

const STEPS = [
  {
    step: "01",
    title: "Le client ouvre un ticket",
    body: "Un objet court et une description suffisent. Aucun formulaire, aucun sélecteur de catégorie.",
  },
  {
    step: "02",
    title: "L’IA le trie en arrière-plan",
    body: "Catégorie, priorité et brouillon de réponse sont ajoutés de façon asynchrone — le client n’attend jamais.",
  },
  {
    step: "03",
    title: "Un agent le résout",
    body: "L’agent part du brouillon, ajuste l’essentiel et marque la conversation comme résolue.",
  },
];

const ROLES = [
  {
    icon: Users,
    name: "Client",
    body: "Ouvrir des tickets, suivre la conversation et voir le statut évoluer.",
  },
  {
    icon: UserCheck,
    name: "Agent",
    body: "Traiter des files priorisées, répondre depuis les brouillons IA et interroger la base de connaissances.",
  },
  {
    icon: Shield,
    name: "Admin",
    body: "Suivre la santé des services, la couverture du triage, l’ancienneté du backlog et l’activité de l’équipe.",
  },
];

/** Illustrative queue rows for the hero preview — not live data. */
const PREVIEW_ROWS = [
  {
    id: 412,
    subject: "La facture affiche un taux de TVA erroné",
    tag: "facturation",
    level: "Haute",
    tone: "bg-rose-50 text-rose-700",
  },
  {
    id: 411,
    subject: "Impossible d’envoyer des photos depuis le mobile",
    tag: "mobile",
    level: "Moyenne",
    tone: "bg-amber-50 text-amber-700",
  },
  {
    id: 409,
    subject: "Demande : exporter le planning du projet en PDF",
    tag: "évolution",
    level: "Basse",
    tone: "bg-slate-100 text-slate-600",
  },
];

function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- .ico has no
    // decoder in the Next image optimizer; serve the static file as-is.
    <img
      src="/helpdesk.png"
      alt=""
      width={128}
      height={128}
      className={`${className} rounded-lg object-contain`}
    />
  );
}

export default function HomePage() {
  const router = useRouter();
  const { isLoading, isAuthenticated, isAgent, login } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace(isAgent ? "/queue" : "/tickets");
    }
  }, [isLoading, isAuthenticated, isAgent, router]);

  if (isLoading || isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-helpdesk-600 border-t-transparent" />
          <p className="text-sm font-medium text-slate-600">
            Chargement de Smart Helpdesk...
          </p>
        </div>
      </div>
    );
  }

  const signIn = () => login();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* ---------------------------------------------------------- navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/85 backdrop-blur">
        <nav
          className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6"
          aria-label="Principale"
        >
          <a href="#top" className="flex items-center gap-2.5">
            <Logo />
            <span className="text-sm font-bold tracking-tight sm:text-base">
              Smart Helpdesk
            </span>
          </a>

          <div className="hidden items-center gap-1 md:flex">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                {link.label}
              </a>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={signIn}
              className="inline-flex items-center gap-1.5 rounded-xl bg-helpdesk-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-helpdesk-700"
            >
              <LogIn className="h-4 w-4" />
              Se connecter
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-label="Afficher ou masquer la navigation"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 md:hidden"
            >
              {menuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </nav>

        {menuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-2 md:hidden">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                {link.label}
              </a>
            ))}
          </div>
        )}
      </header>

      <main id="top">
        {/* ------------------------------------------------------------ hero */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(45rem_30rem_at_70%_-10%,rgba(99,102,241,0.14),transparent)]"
          />
          <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
            <div className="grid items-center gap-12 lg:grid-cols-2">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-helpdesk-200 bg-helpdesk-50 px-3 py-1 text-xs font-semibold text-helpdesk-700">
                  <Sparkles className="h-3.5 w-3.5" />
                  Le triage IA s’exécute sur chaque ticket
                </span>

                <h1 className="mt-5 text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl">
                  Un support qui se trie tout seul
                  <span className="text-helpdesk-600">
                    {" "}
                    avant même que vous l’ouvriez
                  </span>
                </h1>

                <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
                  Smart Helpdesk catégorise, priorise et rédige une réponse
                  pour chaque ticket entrant — vos agents partent donc d’une
                  réponse, pas d’une page blanche.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={signIn}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-helpdesk-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-helpdesk-700"
                  >
                    <LogIn className="h-4 w-4" />
                    Se connecter
                  </button>
                  <a
                    href="#how"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Voir comment ça marche
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>

                <p className="mt-4 text-xs text-slate-500">
                  Authentification unique · votre rôle détermine ce que vous voyez
                </p>
              </div>

              <div className="relative">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-200/60">
                  <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                    <Logo className="h-6 w-6" />
                    <span className="text-xs font-bold">
                      Espace de travail agent
                    </span>
                    <span className="ml-auto rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                      3 sans réponse
                    </span>
                  </div>

                  <ul className="divide-y divide-slate-100">
                    {PREVIEW_ROWS.map((row) => (
                      <li key={row.id} className="flex items-center gap-3 py-3">
                        <span className="font-mono text-[10px] font-semibold text-slate-400">
                          #{row.id}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-800">
                          {row.subject}
                        </span>
                        <span className="hidden shrink-0 rounded-md bg-helpdesk-50 px-1.5 py-0.5 text-[10px] font-medium text-helpdesk-700 sm:inline">
                          {row.tag}
                        </span>
                        <span
                          className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${row.tone}`}
                        >
                          {row.level}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-1 flex items-center gap-2 rounded-xl bg-helpdesk-50 p-3">
                    <Sparkles className="h-4 w-4 shrink-0 text-helpdesk-600" />
                    <p className="text-[11px] leading-snug text-helpdesk-900">
                      <span className="font-semibold">Brouillon IA prêt</span> —
                      le taux de TVA a changé le 1er janvier ; voici la facture
                      corrigée…
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* -------------------------------------------------------- features */}
        <section id="features" className="border-t border-slate-200 bg-slate-50">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Conçu pour le travail réel, pas pour la démo
            </h2>
            <p className="mt-3 max-w-2xl text-sm text-slate-600">
              Quatre choses qui changent vraiment la façon de gérer une file de support.
            </p>

            <div className="mt-10 grid gap-5 sm:grid-cols-2">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-slate-300"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-helpdesk-50 text-helpdesk-600">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-base font-bold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------ how it works */}
        <section id="how" className="border-t border-slate-200">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Trois étapes, dont une automatique
            </h2>

            <ol className="mt-10 grid gap-5 md:grid-cols-3">
              {STEPS.map(({ step, title, body }) => (
                <li
                  key={step}
                  className="rounded-2xl border border-slate-200 p-6"
                >
                  <span className="font-mono text-xs font-bold text-helpdesk-600">
                    {step}
                  </span>
                  <h3 className="mt-3 text-base font-bold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ----------------------------------------------------------- roles */}
        <section id="roles" className="border-t border-slate-200 bg-helpdesk-900">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Une seule connexion, trois espaces de travail
            </h2>
            <p className="mt-3 max-w-2xl text-sm text-slate-300">
              Votre compte détermine les écrans qui s’ouvrent. Personne n’a rien à configurer.
            </p>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {ROLES.map(({ icon: Icon, name, body }) => (
                <div
                  key={name}
                  className="rounded-2xl border border-helpdesk-800 bg-helpdesk-800/50 p-6"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-helpdesk-500/15 text-helpdesk-300">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-base font-bold text-white">{name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-300">
                    {body}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-12 flex flex-col items-start gap-4 rounded-2xl border border-helpdesk-800 bg-helpdesk-800/40 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-base font-bold text-white">
                  Prêt à prendre votre file en main ?
                </p>
                <p className="mt-1 text-sm text-slate-300">
                  Connectez-vous et arrivez directement sur le bon espace de travail.
                </p>
              </div>
              <button
                type="button"
                onClick={signIn}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-100"
              >
                <LogIn className="h-4 w-4" />
                Se connecter
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* ---------------------------------------------------------- footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <Logo className="h-5 w-5" />
            <span className="font-semibold text-slate-700">Smart Helpdesk</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Ticket className="h-3.5 w-3.5" />
            <span>Espace de support propulsé par l’IA</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
