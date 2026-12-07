const ALLOWED_TAGS = new Set([
  "section", "article", "div", "span", "p", "br", "hr",
  "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "dl", "dt", "dd",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "colgroup", "col",
  "strong", "b", "em", "i", "u", "s", "small", "mark", "sub", "sup",
  "blockquote", "code", "pre", "kbd", "samp", "abbr", "time",
  "a", "figure", "figcaption", "header", "footer", "main", "aside", "nav",
  "progress", "meter", "details", "summary", "label", "output",
]);

const VOID_TAGS = new Set(["br", "hr", "col", "img", "input"]);

const GLOBAL_ATTRS = new Set([
  "style", "class", "title", "role", "id",
  "aria-label", "aria-labelledby", "aria-describedby", "aria-hidden",
  "aria-valuenow", "aria-valuemin", "aria-valuemax", "aria-level",
  "colspan", "rowspan", "scope", "datetime", "value", "max", "min", "open",
]);

const TAG_ATTRS: Record<string, Set<string>> = {
  a: new Set(["href", "target", "rel"]),
};

const DANGEROUS_URL = /^\s*(javascript|vbscript|file|data)\s*:/i;
const DANGEROUS_CSS = /(expression\s*\(|javascript\s*:|vbscript\s*:|@import|behavior\s*:|url\s*\(\s*['"]?\s*(javascript|data|vbscript))/i;

const ATTR_PATTERN =
  /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

const TAG_PATTERN =
  /<\/?\s*([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)\/?>/g;

const PAIRED_BLOCKED =
  /<\s*(script|style|iframe|object|embed|form|template|noscript|svg|math|frameset|frame|applet)\b[\s\S]*?<\s*\/\s*\1\s*>/gi;

const UNPAIRED_BLOCKED =
  /<\s*\/?\s*(script|style|iframe|object|embed|form|template|noscript|svg|math|frameset|frame|applet|link|meta|base|img|input|button|select|textarea|audio|video|source|track|portal|dialog)\b(?:[^>"']|"[^"]*"|'[^']*')*\/?>/gi;

function sanitizeStyle(value: string): string | null {
  if (DANGEROUS_CSS.test(value)) return null;
  const cleaned = value.replace(/[<>]/g, "").trim();
  return cleaned.length > 0 && cleaned.length <= 600 ? cleaned : null;
}

function sanitizeUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || DANGEROUS_URL.test(trimmed)) return null;
  if (/^(https?:|mailto:|tel:|#|\/)/i.test(trimmed)) return trimmed;
  return null;
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function rebuildAttributes(tag: string, rawAttrs: string): string {
  const allowed = TAG_ATTRS[tag];
  const kept: string[] = [];
  let match: RegExpExecArray | null;
  ATTR_PATTERN.lastIndex = 0;

  while ((match = ATTR_PATTERN.exec(rawAttrs)) !== null) {
    const name = match[1].toLowerCase();
    const raw = match[2] ?? match[3] ?? match[4] ?? "";

    if (name.startsWith("on") || name === "srcdoc" || name === "formaction") {
      continue;
    }
    if (!GLOBAL_ATTRS.has(name) && !(allowed && allowed.has(name))) {
      continue;
    }

    if (name === "style") {
      const style = sanitizeStyle(raw);
      if (style) kept.push(`style="${escapeAttribute(style)}"`);
      continue;
    }
    if (name === "href") {
      const href = sanitizeUrl(raw);
      if (href) kept.push(`href="${escapeAttribute(href)}"`);
      continue;
    }
    if (name === "target") {
      kept.push('target="_blank"', 'rel="noopener noreferrer"');
      continue;
    }
    if (name === "rel") {
      continue;
    }
    kept.push(`${name}="${escapeAttribute(raw)}"`);
  }

  return kept.length > 0 ? ` ${kept.join(" ")}` : "";
}

/**
 * Allow-list sanitizer for the HTML fragments produced by ai-service.
 * Every tag and attribute is rebuilt from scratch, so nothing from the model
 * (or from a prompt-injected document) is ever passed through verbatim.
 */
export function sanitizeHtmlFragment(input: string): string {
  if (!input) return "";

  let html = input.replace(/<!--[\s\S]*?-->/g, "");
  html = html.replace(PAIRED_BLOCKED, "");
  html = html.replace(UNPAIRED_BLOCKED, "");

  html = html.replace(TAG_PATTERN, (full, rawName: string, rawAttrs: string) => {
    const tag = rawName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return "";

    const isClosing = /^<\s*\//.test(full);
    if (isClosing) {
      return VOID_TAGS.has(tag) ? "" : `</${tag}>`;
    }
    if (VOID_TAGS.has(tag)) {
      return `<${tag}${rebuildAttributes(tag, rawAttrs)} />`;
    }
    return `<${tag}${rebuildAttributes(tag, rawAttrs)}>`;
  });

  return html.trim();
}
