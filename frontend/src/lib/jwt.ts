import type { Role } from "@/types/helpdesk";

interface JwtPayload {
  sub?: string;
  preferred_username?: string;
  name?: string;
  email?: string;
  realm_access?: {
    roles?: string[];
  };
  [key: string]: unknown;
}

const VALID_ROLES = new Set<Role>(["CUSTOMER", "AGENT", "ADMIN"]);

export function decodeJwtPayload(token: string | null | undefined): JwtPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length < 2) return null;
  try {
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

export function extractRolesFromAccessToken(accessToken: string | null | undefined): Role[] {
  const payload = decodeJwtPayload(accessToken);
  const rawRoles = payload?.realm_access?.roles;
  if (!Array.isArray(rawRoles)) return [];
  const matched: Role[] = [];
  for (const r of rawRoles) {
    const upper = r.toUpperCase() as Role;
    if (VALID_ROLES.has(upper) && !matched.includes(upper)) {
      matched.push(upper);
    }
  }
  return matched;
}

export function getPrimaryRole(roles: Role[]): Role {
  if (roles.includes("ADMIN")) return "ADMIN";
  if (roles.includes("AGENT")) return "AGENT";
  return "CUSTOMER";
}
