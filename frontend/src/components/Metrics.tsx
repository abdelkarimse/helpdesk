"use client";

import React from "react";
import type { DayBucket, Distribution } from "@/lib/ticketInsights";

/**
 * Small dashboard primitives. Deliberately dependency-free: the headline
 * numbers are stat tiles (no chart earns its place at this data size) and the
 * distributions are single-hue magnitude bars with direct labels.
 */

type Tone = "neutral" | "info" | "warning" | "positive" | "critical";

const TONE_VALUE: Record<Tone, string> = {
  neutral: "text-slate-900",
  info: "text-blue-700",
  warning: "text-amber-700",
  positive: "text-emerald-700",
  critical: "text-rose-700",
};

const TONE_ICON: Record<Tone, string> = {
  neutral: "bg-slate-100 text-slate-500",
  info: "bg-blue-50 text-blue-600",
  warning: "bg-amber-50 text-amber-600",
  positive: "bg-emerald-50 text-emerald-600",
  critical: "bg-rose-50 text-rose-600",
};

const TONE_ACTIVE: Record<Tone, string> = {
  neutral: "border-slate-300 bg-slate-50 ring-1 ring-slate-200",
  info: "border-blue-300 bg-blue-50/50 ring-1 ring-blue-200",
  warning: "border-amber-300 bg-amber-50/50 ring-1 ring-amber-200",
  positive: "border-emerald-300 bg-emerald-50/50 ring-1 ring-emerald-200",
  critical: "border-rose-300 bg-rose-50/50 ring-1 ring-rose-200",
};

export interface StatTileProps {
  label: string;
  value: React.ReactNode;
  hint?: string;
  tone?: Tone;
  icon?: React.ComponentType<{ className?: string }>;
  onClick?: () => void;
  active?: boolean;
}

export function StatTile({
  label,
  value,
  hint,
  tone = "neutral",
  icon: Icon,
  onClick,
  active = false,
}: StatTileProps) {
  const base =
    "flex h-full w-full flex-col justify-between rounded-2xl border p-4 text-left transition";
  const state = active
    ? TONE_ACTIVE[tone]
    : "border-slate-200 bg-white hover:border-slate-300";

  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {Icon && (
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${TONE_ICON[tone]}`}
          >
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <p className={`mt-2 text-2xl font-bold tabular-nums ${TONE_VALUE[tone]}`}>
        {value}
      </p>
      {hint && <p className="mt-1 text-[11px] text-slate-500">{hint}</p>}
    </>
  );

  if (!onClick) {
    return <div className={`${base} ${state}`}>{body}</div>;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`${base} ${state}`}
    >
      {body}
    </button>
  );
}

/** A labelled progress meter for a single ratio (0..1). */
export function RatioMeter({
  label,
  ratio,
  caption,
}: {
  label: string;
  ratio: number;
  caption?: string;
}) {
  const pct = Math.round(Math.min(1, Math.max(0, ratio)) * 100);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="text-sm font-bold tabular-nums text-slate-900">{pct}%</p>
      </div>
      <div
        className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100"
        role="img"
        aria-label={`${label} : ${pct} pour cent`}
      >
        <div
          className="h-full rounded-full bg-helpdesk-600 transition-[width] duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
      {caption && <p className="mt-1.5 text-[11px] text-slate-500">{caption}</p>}
    </div>
  );
}

/**
 * Horizontal magnitude bars, one hue. Each row is directly labelled with its
 * value, so the bars carry comparison and the text carries the number.
 */
export function BarList({
  items,
  total,
  emptyLabel = "Aucune donnée pour le moment",
  max = 8,
  renderLabel,
}: {
  items: Distribution[];
  total?: number;
  emptyLabel?: string;
  max?: number;
  renderLabel?: (item: Distribution) => React.ReactNode;
}) {
  const ranked = items.filter((i) => i.count > 0);
  const visible = ranked.slice(0, max);
  const hiddenCount = ranked.length - visible.length;

  if (visible.length === 0) {
    return <p className="py-6 text-center text-xs text-slate-500">{emptyLabel}</p>;
  }

  const scale = Math.max(...visible.map((i) => i.count), 1);
  const denominator = total && total > 0 ? total : null;

  return (
    <ul className="space-y-2.5">
      {visible.map((item) => {
        const width = Math.max(2, (item.count / scale) * 100);
        const share = denominator
          ? ` (${Math.round((item.count / denominator) * 100)}%)`
          : "";
        return (
          <li key={item.key}>
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-xs font-medium text-slate-700">
                {renderLabel ? renderLabel(item) : item.label}
              </span>
              <span className="shrink-0 text-xs font-semibold tabular-nums text-slate-900">
                {item.count}
                <span className="font-normal text-slate-400">{share}</span>
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-helpdesk-600"
                style={{ width: `${width}%` }}
                title={`${item.label}: ${item.count}`}
              />
            </div>
          </li>
        );
      })}
      {hiddenCount > 0 && (
        <li className="pt-1 text-[11px] text-slate-500">+ {hiddenCount} more</li>
      )}
    </ul>
  );
}

/**
 * Status mix as one stacked bar. Status hues are reserved (they match
 * StatusBadge), and every segment is named in the legend — identity is never
 * carried by colour alone.
 */
const STATUS_FILL: Record<string, string> = {
  OPEN: "bg-helpdesk-400",
  IN_PROGRESS: "bg-helpdesk-orange",
  SOLVED: "bg-emerald-500",
};

export function StatusMixBar({ items }: { items: Distribution[] }) {
  const total = items.reduce((sum, i) => sum + i.count, 0);

  if (total === 0) {
    return (
      <p className="py-6 text-center text-xs text-slate-500">
        No tickets to summarise yet
      </p>
    );
  }

  return (
    <div>
      <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-slate-100">
        {items
          .filter((i) => i.count > 0)
          .map((item) => (
            <div
              key={item.key}
              className={`h-full first:rounded-l-full last:rounded-r-full ${
                STATUS_FILL[item.key] ?? "bg-slate-400"
              }`}
              style={{ width: `${(item.count / total) * 100}%` }}
              title={`${item.label}: ${item.count}`}
            />
          ))}
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
        {items.map((item) => (
          <li key={item.key} className="flex items-center gap-1.5 text-xs">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                STATUS_FILL[item.key] ?? "bg-slate-400"
              }`}
            />
            <span className="text-slate-600">{item.label}</span>
            <span className="font-semibold tabular-nums text-slate-900">
              {item.count}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Ticket volume over a trailing window: two series, so both are named in the
 * legend and the y-scale is shared (never a second axis). Columns are thin,
 * rounded at the data end, separated by a surface gap, and only the peak day
 * is direct-labelled — every column carries its numbers in the hover title.
 */
export function VolumeChart({
  buckets,
  emptyLabel = "Aucune activité sur cette période",
}: {
  buckets: DayBucket[];
  emptyLabel?: string;
}) {
  const peak = Math.max(...buckets.map((b) => Math.max(b.created, b.solved)), 0);

  if (peak === 0) {
    return <p className="py-10 text-center text-xs text-slate-500">{emptyLabel}</p>;
  }

  // Round the axis up to a clean tick so the gridline means something.
  const step = peak <= 4 ? 1 : peak <= 10 ? 2 : Math.ceil(peak / 5);
  const ceiling = Math.ceil(peak / step) * step;
  const height = (value: number) => `${(value / ceiling) * 100}%`;

  return (
    <div>
      <ul className="mb-4 flex flex-wrap gap-x-4 gap-y-1.5">
        <li className="flex items-center gap-1.5 text-xs">
          <span className="h-2 w-2 rounded-full bg-helpdesk-500" />
          <span className="text-slate-600">Créés</span>
        </li>
        <li className="flex items-center gap-1.5 text-xs">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="text-slate-600">Résolus</span>
        </li>
      </ul>

      <div className="relative">
        {/* Recessive reference lines — no boxed axis, no chart junk. */}
        <div aria-hidden className="absolute inset-0 flex flex-col justify-between">
          {[0, 1, 2].map((n) => (
            <div key={n} className="border-t border-dashed border-slate-100" />
          ))}
        </div>

        <div className="relative flex h-40 items-end gap-1.5 sm:gap-2">
          {buckets.map((bucket) => {
            const isPeak = Math.max(bucket.created, bucket.solved) === peak;
            return (
              <div
                key={bucket.key}
                className="group flex h-full min-w-0 flex-1 flex-col justify-end"
                title={`${bucket.label} — ${bucket.created} créés, ${bucket.solved} résolus`}
              >
                {isPeak && (
                  <span className="mb-1 text-center text-[10px] font-bold tabular-nums text-slate-700">
                    {Math.max(bucket.created, bucket.solved)}
                  </span>
                )}
                <div className="flex h-full items-end justify-center gap-[2px]">
                  <div
                    className="w-1/2 max-w-[14px] rounded-t bg-helpdesk-500 transition group-hover:bg-helpdesk-600"
                    style={{ height: height(bucket.created) }}
                  />
                  <div
                    className="w-1/2 max-w-[14px] rounded-t bg-emerald-500 transition group-hover:bg-emerald-600"
                    style={{ height: height(bucket.solved) }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-2 flex gap-1.5 border-t border-slate-200 pt-2 sm:gap-2">
        {buckets.map((bucket, index) => (
          <span
            key={bucket.key}
            className="min-w-0 flex-1 text-center text-[9px] text-slate-400"
          >
            {/* Thin out tick labels so they never collide on narrow screens. */}
            {index % 3 === 0 || index === buckets.length - 1 ? bucket.label : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

export function PanelCard({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          {description && (
            <p className="mt-0.5 text-xs text-slate-500">{description}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}
