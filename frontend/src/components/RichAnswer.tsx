"use client";

import React, { useMemo } from "react";
import { sanitizeHtmlFragment } from "@/lib/sanitizeHtml";
import type { AnswerFormat } from "@/types/helpdesk";

type Node = React.ReactNode;

const INLINE_PATTERN =
  /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(__[^_\n]+__)|(\*[^*\n]+\*)|(\[[^\]\n]+\]\([^)\s]+\))|(~~[^~\n]+~~)/g;

function renderInline(text: string, keyPrefix: string): Node[] {
  const nodes: Node[] = [];
  let cursor = 0;
  let index = 0;
  let match: RegExpExecArray | null;
  const pattern = new RegExp(INLINE_PATTERN.source, "g");

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > cursor) {
      nodes.push(text.slice(cursor, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-i${index++}`;

    if (token.startsWith("`")) {
      nodes.push(
        <code
          key={key}
          className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[0.85em] text-slate-800"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("**") || token.startsWith("__")) {
      nodes.push(
        <strong key={key} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("~~")) {
      nodes.push(
        <s key={key} className="text-slate-500">
          {token.slice(2, -2)}
        </s>
      );
    } else if (token.startsWith("[")) {
      const split = token.indexOf("](");
      const label = token.slice(1, split);
      const href = token.slice(split + 2, -1);
      const safe = /^(https?:\/\/|mailto:|\/|#)/i.test(href) ? href : "#";
      nodes.push(
        <a
          key={key}
          href={safe}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-helpdesk-600 underline underline-offset-2 hover:text-helpdesk-700"
        >
          {label}
        </a>
      );
    } else {
      nodes.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    cursor = match.index + token.length;
  }

  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }
  return nodes.length > 0 ? nodes : [text];
}

const HEADING_CLASSES: Record<number, string> = {
  1: "mt-5 text-base font-bold text-slate-900 first:mt-0",
  2: "mt-5 text-sm font-bold uppercase tracking-wide text-slate-900 first:mt-0",
  3: "mt-4 text-sm font-bold text-slate-900 first:mt-0",
  4: "mt-3 text-xs font-bold uppercase tracking-wide text-slate-600 first:mt-0",
  5: "mt-3 text-xs font-semibold text-slate-600 first:mt-0",
  6: "mt-3 text-xs font-semibold text-slate-500 first:mt-0",
};

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  return /^\s*\|?[\s:|-]*-[\s:|-]*\|?\s*$/.test(line) && line.includes("-");
}

function isTableRow(line: string): boolean {
  return /^\s*\|.*\|\s*$/.test(line);
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const isDiagram = language === "mermaid";
  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
      {(language || isDiagram) && (
        <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-1.5">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            {isDiagram ? "diagramme" : language}
          </span>
        </div>
      )}
      <pre className="overflow-x-auto px-3 py-2.5">
        <code className="font-mono text-[11px] leading-relaxed text-slate-800">
          {code}
        </code>
      </pre>
    </div>
  );
}

function parseBlocks(source: string, keyPrefix: string): Node[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: Node[] = [];
  let i = 0;
  let key = 0;

  const nextKey = () => `${keyPrefix}-b${key++}`;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    const fence = /^\s*```\s*([a-zA-Z0-9_+-]*)\s*$/.exec(line);
    if (fence) {
      const language = fence[1].toLowerCase();
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) {
        body.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <CodeBlock key={nextKey()} language={language} code={body.join("\n")} />
      );
      continue;
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const Tag = `h${Math.min(level + 2, 6)}` as keyof JSX.IntrinsicElements;
      const k = nextKey();
      blocks.push(
        <Tag key={k} className={HEADING_CLASSES[level]}>
          {renderInline(heading[2], k)}
        </Tag>
      );
      i += 1;
      continue;
    }

    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      blocks.push(<hr key={nextKey()} className="my-4 border-slate-200" />);
      i += 1;
      continue;
    }

    if (isTableRow(line) && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && isTableRow(lines[i])) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      const k = nextKey();
      blocks.push(
        <div key={k} className="my-3 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-slate-50">
              <tr>
                {headers.map((header, index) => (
                  <th
                    key={`${k}-h${index}`}
                    className="whitespace-nowrap border-b border-slate-200 px-3 py-2 font-semibold text-slate-600"
                  >
                    {renderInline(header, `${k}-h${index}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={`${k}-r${rowIndex}`} className="even:bg-slate-50/50">
                  {headers.map((_, cellIndex) => (
                    <td
                      key={`${k}-r${rowIndex}c${cellIndex}`}
                      className="border-b border-slate-100 px-3 py-2 align-top text-slate-700"
                    >
                      {renderInline(row[cellIndex] ?? "", `${k}-r${rowIndex}c${cellIndex}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const quoted: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoted.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      const k = nextKey();
      blocks.push(
        <blockquote
          key={k}
          className="my-3 rounded-r-xl border-l-4 border-helpdesk-300 bg-helpdesk-50/60 px-4 py-3 text-slate-700"
        >
          {parseBlocks(quoted.join("\n"), k)}
        </blockquote>
      );
      continue;
    }

    const orderedStart = /^\s*\d+[.)]\s+/.test(line);
    const unorderedStart = /^\s*[-*+]\s+/.test(line);
    if (orderedStart || unorderedStart) {
      const items: string[] = [];
      const itemPattern = orderedStart ? /^\s*\d+[.)]\s+/ : /^\s*[-*+]\s+/;
      while (i < lines.length && itemPattern.test(lines[i])) {
        let item = lines[i].replace(itemPattern, "");
        i += 1;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !itemPattern.test(lines[i])) {
          item += " " + lines[i].trim();
          i += 1;
        }
        items.push(item);
      }
      const k = nextKey();
      const ListTag = orderedStart ? "ol" : "ul";
      blocks.push(
        <ListTag
          key={k}
          className={`my-2.5 space-y-1.5 pl-5 ${
            orderedStart ? "list-decimal" : "list-disc"
          } marker:text-slate-400`}
        >
          {items.map((item, index) => (
            <li key={`${k}-li${index}`} className="leading-relaxed text-slate-700">
              {renderInline(item, `${k}-li${index}`)}
            </li>
          ))}
        </ListTag>
      );
      continue;
    }

    const paragraph: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*```/.test(lines[i]) &&
      !/^#{1,6}\s/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !isTableRow(lines[i])
    ) {
      paragraph.push(lines[i].trim());
      i += 1;
    }
    if (paragraph.length === 0) {
      i += 1;
      continue;
    }
    const k = nextKey();
    blocks.push(
      <p key={k} className="my-2 leading-relaxed text-slate-700 first:mt-0">
        {renderInline(paragraph.join(" "), k)}
      </p>
    );
  }

  return blocks;
}

export function MarkdownView({
  content,
  className = "",
}: {
  content: string;
  className?: string;
}) {
  const blocks = useMemo(() => parseBlocks(content ?? "", "md"), [content]);
  return <div className={`text-sm ${className}`}>{blocks}</div>;
}

export function HtmlView({
  content,
  className = "",
}: {
  content: string;
  className?: string;
}) {
  const html = useMemo(() => sanitizeHtmlFragment(content ?? ""), [content]);
  return (
    <div
      className={`helpdesk-ai-html text-sm text-slate-700 ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function RichAnswer({
  content,
  format = "MARKDOWN",
  className = "",
}: {
  content: string;
  format?: AnswerFormat;
  className?: string;
}) {
  if (!content || !content.trim()) {
    return (
      <p className={`text-sm italic text-slate-400 ${className}`}>
        Aucune réponse n’a été renvoyée.
      </p>
    );
  }

  if (format === "HTML") {
    return <HtmlView content={content} className={className} />;
  }
  if (format === "PLAIN") {
    return (
      <p className={`whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700 ${className}`}>
        {content}
      </p>
    );
  }
  return <MarkdownView content={content} className={className} />;
}
