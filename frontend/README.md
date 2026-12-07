# Smart Helpdesk — Web Frontend (Next.js)

Modern Next.js (App Router + TypeScript + Tailwind CSS) frontend built against the **Smart Helpdesk** microservices contract.

## Architecture & Contract Alignment

- **Origin & Port**: Runs on `http://localhost:3000` (`npm run dev` / `npm run start`).
- **Gateway Proxy (CORS workaround)**: `next.config.mjs` rewrites `/api/:path*` to `http://localhost:8080/:path*` (`GATEWAY_URL`) so browser requests never hit CORS preflight blocks while the gateway lacks a `CorsWebFilter`.
- **Auth (Keycloak OIDC + PKCE S256)**: Powered by `oidc-client-ts` against `http://localhost:8180/realms/helpdesk` (`client_id: helpdesk-ui`). Sends the **access token** (`Authorization: Bearer <access_token>`) on every API call, reads `realm_access.roles` directly from the access token payload, and handles `401` by attempting a silent refresh before redirecting to login.
- **Role-Gated Screens**:
  - `CUSTOMER`: **My Tickets** (`/tickets`), **New Ticket** (`/tickets/new`), **Ticket Detail & Thread** (`/tickets/[id]`).
  - `AGENT`: **Agent Queue** (`/queue`), **Ticket Detail** with AI `suggestedReply` prefill (`/tickets/[id]`), **AI Assistant** (`/assistant` + slide-over drawer).
  - `ADMIN`: All Agent capabilities + **Knowledge Base** (`/knowledge`) document upload & indexing monitor.
- **Async AI Triage & Indexing**:
  - After creating a ticket, `/tickets/[id]` automatically polls for `category`, `priority`, and `suggestedReply` filled asynchronously via RabbitMQ.
  - Knowledge documents in `INDEXING` status auto-refresh until embedding/Qdrant indexing finishes.
- **LocalDateTime Parsing**: Java `LocalDateTime` timestamps (without `Z`) are parsed strictly as local time in `src/lib/date.ts`.

## Getting Started

1. Start the backend infrastructure and services:
   ```bash
   cd infra && docker compose up -d
   # Then start: config_service (8888) -> discovery_servic (8761) -> gateway_service (8080)
   # -> ticket-service (8081), document_service (8082), ai-service (8083)
   ```

2. Create test users in Keycloak (`http://localhost:8180`) under the `helpdesk` realm and assign realm roles `CUSTOMER`, `AGENT`, or `ADMIN`.

3. Install dependencies and start the frontend on port `3000`:
   ```bash
   npm install
   npm run dev
   ```

4. Open `http://localhost:3000`.
