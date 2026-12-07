"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  Check,
  Code2,
  Copy,
  FileText,
  Loader2,
  MessagesSquare,
  Send,
  Square,
  Trash2,
  User,
} from "lucide-react";
import { ApiError, askAiAssistant } from "@/lib/api";
import { RichAnswer } from "@/components/RichAnswer";
import type { AnswerFormat } from "@/types/helpdesk";

export interface ChatTurn {
  id: string;
  role: "user" | "assistant" | "error";
  content: string;
  format: AnswerFormat;
  createdAt: string;
}

interface AiAssistantPanelProps {
  compact?: boolean;
  suggestedPrompt?: string;
  onUseAnswer?: (answer: string) => void;
}

const SAMPLE_QUESTIONS = [
  "Comment réinitialiser le mot de passe d’un client ?",
  "Quel est notre SLA pour les problèmes de facturation en priorité HAUTE ?",
  "Résume l’état de la file et les tickets les plus urgents",
];

const FORMATS: { value: AnswerFormat; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: "MARKDOWN", label: "Markdown", icon: FileText },
  { value: "HTML", label: "Visuel", icon: Code2 },
];

function nowLabel(): string {
  return new Date().toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AiAssistantPanel({
  compact = false,
  suggestedPrompt,
  onUseAnswer,
}: AiAssistantPanelProps) {
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [question, setQuestion] = useState(suggestedPrompt || "");
  const [format, setFormat] = useState<AnswerFormat>("MARKDOWN");
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (suggestedPrompt) {
      setQuestion(suggestedPrompt);
    }
  }, [suggestedPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const pushTurn = (turn: ChatTurn) => setMessages((prev) => [...prev, turn]);

  const resetConversation = () => {
    setMessages([]);
    setConversationId(null);
  };

  const handleCancel = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
    pushTurn({
      id: `${Date.now()}-cancelled`,
      role: "error",
      content: "Requête annulée.",
      format: "PLAIN",
      createdAt: nowLabel(),
    });
  };

  const submitQuestion = async (textToSend?: string) => {
    const trimmed = (textToSend ?? question).trim();
    if (!trimmed || isLoading) return;

    pushTurn({
      id: `${Date.now()}-user`,
      role: "user",
      content: trimmed,
      format: "PLAIN",
      createdAt: nowLabel(),
    });
    if (!textToSend) setQuestion("");
    setIsLoading(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const res = await askAiAssistant(trimmed, {
        conversationId,
        format,
        signal: controller.signal,
      });
      if (res.conversationId) {
        setConversationId(res.conversationId);
      }
      pushTurn({
        id: `${Date.now()}-assistant`,
        role: "assistant",
        content: res.answer,
        format: res.format ?? format,
        createdAt: nowLabel(),
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      pushTurn({
        id: `${Date.now()}-error`,
        role: "error",
        content:
          err instanceof ApiError
            ? err.message
            : "Impossible de joindre le service d’assistant IA.",
        format: "PLAIN",
        createdAt: nowLabel(),
      });
    } finally {
      abortControllerRef.current = null;
      setIsLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="flex h-full w-full min-w-0 flex-col bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-2.5">
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {FORMATS.map((item) => {
              const Icon = item.icon;
              const active = format === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setFormat(item.value)}
                  aria-pressed={active}
                  title={
                    item.value === "HTML"
                      ? "Réponses enrichies: cartes, tableaux et indicateurs"
                      : "Réponses Markdown compactes"
                  }
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                    active
                      ? "bg-white text-helpdesk-700 shadow-sm ring-1 ring-slate-200"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
          {conversationId && (
            <span
              title={`Conversation ${conversationId}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-helpdesk-50 px-2.5 py-1 text-[11px] font-medium text-helpdesk-700"
            >
              <MessagesSquare className="h-3 w-3" />
              Fil suivi
            </span>
          )}
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={resetConversation}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Nouvelle conversation
          </button>
        )}
      </div>

      <div
        className={`w-full flex-1 space-y-4 overflow-y-auto px-5 py-4 ${
          compact ? "min-h-[340px]" : "min-h-[460px]"
        }`}
      >
        {messages.length === 0 ? (
          <div className="flex h-full w-full flex-col items-center justify-center py-10 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-helpdesk-50 text-helpdesk-600">
              <Bot className="h-6 w-6" />
            </div>
            <p className="text-base font-medium text-slate-900">
              Posez une question sur les procédures, la file ou un ticket précis
            </p>
            <p className="mt-1.5 max-w-lg text-sm text-slate-500">
              L’assistant interroge la base de connaissances indexée et peut
              consulter en direct les tickets, l’historique d’un client et les
              indicateurs de la file. Vous pouvez annuler une requête à tout
              moment.
            </p>
            <div className="mt-6 flex max-w-2xl flex-wrap justify-center gap-2">
              {SAMPLE_QUESTIONS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => submitQuestion(sample)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-helpdesk-300 hover:bg-helpdesk-50 hover:text-helpdesk-700"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((turn) => (
            <div
              key={turn.id}
              className={`flex w-full gap-3 ${
                turn.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {turn.role !== "user" && (
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    turn.role === "error"
                      ? "bg-rose-100 text-rose-600"
                      : "bg-helpdesk-100 text-helpdesk-700"
                  }`}
                >
                  <Bot className="h-4 w-4" />
                </div>
              )}

              <div
                className={`min-w-0 rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  turn.role === "user"
                    ? "max-w-[92%] bg-helpdesk-600 text-white"
                    : turn.role === "error"
                    ? "max-w-[92%] border border-rose-200 bg-rose-50 text-rose-800"
                    : "w-full max-w-[96%] border border-slate-200 bg-white text-slate-800 shadow-sm"
                }`}
              >
                {turn.role === "assistant" ? (
                  <RichAnswer content={turn.content} format={turn.format} />
                ) : (
                  <p className="whitespace-pre-wrap break-words">{turn.content}</p>
                )}

                <div
                  className={`mt-2 flex items-center justify-between gap-4 text-[11px] ${
                    turn.role === "user" ? "text-helpdesk-100" : "text-slate-400"
                  }`}
                >
                  <span>{turn.createdAt}</span>
                  {turn.role === "assistant" && (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleCopy(turn.id, turn.content)}
                        className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-slate-800"
                      >
                        {copiedId === turn.id ? (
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
                      {onUseAnswer && (
                        <button
                          type="button"
                          onClick={() => onUseAnswer(turn.content)}
                          className="font-semibold text-helpdesk-600 hover:text-helpdesk-700"
                        >
                          Insérer dans la réponse
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {turn.role === "user" && (
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-700">
                  <User className="h-4 w-4" />
                </div>
              )}
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-helpdesk-100 text-helpdesk-700">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-helpdesk-100 bg-helpdesk-50/70 px-4 py-3 text-xs font-medium text-helpdesk-800">
              <span>
                Consultation des tickets et de la base de connaissances, puis
                génération de la réponse...
              </span>
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-rose-600 shadow-sm ring-1 ring-rose-200 transition hover:bg-rose-50"
              >
                <Square className="h-3 w-3 fill-current" />
                Annuler
              </button>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuestion();
        }}
        className="w-full border-t border-slate-200 bg-slate-50/60 px-5 py-3.5"
      >
        <div className="flex w-full items-end gap-2.5">
          <textarea
            rows={2}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submitQuestion();
              }
            }}
            placeholder="Posez une question, ou demandez l’état du ticket #42..."
            className="min-h-[56px] flex-1 resize-none rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-helpdesk-500 focus:outline-none focus:ring-2 focus:ring-helpdesk-500/15"
          />
          {isLoading ? (
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              Arrêter
            </button>
          ) : (
            <button
              type="submit"
              disabled={!question.trim()}
              className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-helpdesk-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-helpdesk-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Demander
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
