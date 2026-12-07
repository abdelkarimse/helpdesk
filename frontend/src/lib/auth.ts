import { UserManager, WebStorageStateStore, type User } from "oidc-client-ts";

const KEYCLOAK_URL =
  process.env.NEXT_PUBLIC_KEYCLOAK_URL || "http://localhost:8180";
const REALM = process.env.NEXT_PUBLIC_KEYCLOAK_REALM || "helpdesk";
const CLIENT_ID = process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID || "helpdesk-ui";
const APP_ORIGIN =
  process.env.NEXT_PUBLIC_APP_ORIGIN ||
  (typeof window !== "undefined" ? window.location.origin : "http://localhost:3000");

let userManagerInstance: UserManager | null = null;

export function getUserManager(): UserManager {
  if (typeof window === "undefined") {
    throw new Error("UserManager can only be initialized in the browser.");
  }
  if (!userManagerInstance) {
    userManagerInstance = new UserManager({
      authority: `${KEYCLOAK_URL}/realms/${REALM}`,
      client_id: CLIENT_ID,
      redirect_uri: `${APP_ORIGIN}/auth/callback`,
      post_logout_redirect_uri: `${APP_ORIGIN}/`,
      silent_redirect_uri: `${APP_ORIGIN}/auth/callback`,
      response_type: "code",
      scope: "openid profile email",
      automaticSilentRenew: true,
      loadUserInfo: false,
      userStore: new WebStorageStateStore({ store: window.localStorage }),
      stateStore: new WebStorageStateStore({ store: window.sessionStorage }),
    });
  }
  return userManagerInstance;
}

let renewPromise: Promise<User | null> | null = null;

export async function silentRenewUser(): Promise<User | null> {
  if (typeof window === "undefined") return null;
  if (!renewPromise) {
    renewPromise = getUserManager()
      .signinSilent()
      .catch(() => null)
      .finally(() => {
        renewPromise = null;
      });
  }
  return renewPromise;
}
