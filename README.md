<div align="center">

# 🎧 Smart Helpdesk

**AI-powered customer support platform built on Spring Cloud microservices.**
Tickets are triaged by Claude, agents get grounded reply suggestions from your own SOPs, and every service talks through events.

![Java](https://img.shields.io/badge/Java-21-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot-4.2-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)
![Spring Cloud](https://img.shields.io/badge/Spring_Cloud-2026.0-6DB33F?style=for-the-badge&logo=spring&logoColor=white)
![Spring AI](https://img.shields.io/badge/Spring_AI-2.0-6DB33F?style=for-the-badge&logo=spring&logoColor=white)
<br/>
![Next.js](https://img.shields.io/badge/Next.js-14-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![RabbitMQ](https://img.shields.io/badge/RabbitMQ-3.13-FF6600?style=for-the-badge&logo=rabbitmq&logoColor=white)
![Keycloak](https://img.shields.io/badge/Keycloak-26-4D4D4D?style=for-the-badge&logo=keycloak&logoColor=white)
![Claude](https://img.shields.io/badge/Claude-Sonnet_4.6-D97757?style=for-the-badge&logo=anthropic&logoColor=white)

[Architecture](#-architecture) •
[Features](#-features) •
[Getting started](#-getting-started) •
[API](#-api-reference) •
[AI assistant](#-ai-assistant) •
[Project structure](#-project-structure)

</div>

---

## 🏗 Architecture

<p align="center">
  <img src="docs/architecture.svg" alt="Smart Helpdesk architecture (animated)" width="100%"/>
</p>

<p align="center"><sub>Animated diagram · editable source in <a href="docs/architecture.drawio"><code>docs/architecture.drawio</code></a> (open with <a href="https://github.com/DayuanJiang/next-ai-draw-io">Next AI Draw.io</a> or <a href="https://app.diagrams.net">diagrams.net</a>)</sub></p>

The platform follows a **database-per-service**, **event-driven** design:

- **Edge**: the Next.js UI authenticates users with **Keycloak** (OIDC + PKCE) and sends every call through the **API Gateway**, which validates the JWT and load-balances to services discovered in **Eureka**.
- **Business services**: Ticket, Document and AI services own their data and pull their configuration from the **Config Server**.
- **Async backbone**: a RabbitMQ topic exchange (`helpdesk.exchange`) decouples slow AI work (triage, document indexing) from user-facing requests.
- **AI layer**: the AI Service uses **Spring AI** with **Claude** for reasoning and tool calling, **Ollama** (`nomic-embed-text`) for embeddings, and **Qdrant** as the vector store.

### Services

| Service | Port | Responsibility | Storage |
|---|:---:|---|---|
| `config_service` | `8888` | Centralized configuration (Spring Cloud Config, native profile) | `classpath:/config/*.yml` |
| `discovery_servic` | `8761` | Service registry (Netflix Eureka) | — |
| `gateway_service` | `8080` | Routing, load balancing, JWT validation (OAuth2 resource server) | — |
| `ticket-service` | `8081` | Tickets, conversation threads, status, assignment, KPIs | PostgreSQL `ticket_db` |
| `document_service` | `8082` | Knowledge-base / SOP uploads (≤ 50 MB) and indexing status | PostgreSQL `document_db` + RustFS (S3) |
| `ai-service` | `8083` | Ticket triage, RAG chat assistant, operations briefings | PostgreSQL `ai_db` + Qdrant |
| `frontend` | `3000` | Next.js 14 web app with role-gated screens | — |

### Event flows

| Routing key | Queue | Producer | Consumer | Purpose |
|---|---|---|---|---|
| `ticket.created` | `ticket.created.queue` | ticket-service | ai-service | Start AI triage of a new ticket |
| `ticket.triaged` | `ticket.triaged.queue` | ai-service | ticket-service | Store category, priority and suggested reply |
| `document.uploaded` | `document.uploaded.queue` | document-service | ai-service | Chunk, embed and index a document into Qdrant |

<details open>
<summary><b>🎫 Ticket triage flow</b></summary>

```mermaid
sequenceDiagram
    autonumber
    actor C as Customer
    participant UI as Web UI
    participant GW as API Gateway
    participant TS as Ticket Service
    participant MQ as RabbitMQ
    participant AI as AI Service
    participant LLM as Claude

    C->>UI: Submit new ticket
    UI->>GW: POST /api/ticket-service/api/tickets (Bearer JWT)
    GW->>TS: route (lb://ticket-service)
    TS->>TS: persist ticket (OPEN)
    TS-)MQ: publish ticket.created
    TS-->>UI: 201 Created
    MQ-)AI: consume ticket.created
    AI->>LLM: classify + draft reply
    LLM-->>AI: category, priority, suggestedReply
    AI-)MQ: publish ticket.triaged
    MQ-)TS: consume ticket.triaged
    TS->>TS: update ticket
    UI->>GW: poll ticket until triaged
```

</details>

<details>
<summary><b>📚 Knowledge-base indexing flow (RAG)</b></summary>

```mermaid
sequenceDiagram
    autonumber
    actor A as Admin
    participant DS as Document Service
    participant S3 as RustFS (S3)
    participant MQ as RabbitMQ
    participant AI as AI Service
    participant OL as Ollama
    participant QD as Qdrant

    A->>DS: POST /api/documents/upload (multipart)
    DS->>S3: store object
    DS->>DS: status = INDEXING
    DS-)MQ: publish document.uploaded
    MQ-)AI: consume document.uploaded
    AI->>S3: download object
    AI->>AI: Tika extraction + TokenTextSplitter
    AI->>OL: embed chunks (nomic-embed-text, 768-d)
    AI->>QD: upsert vectors (helpdesk_documents)
    AI->>DS: PUT /{id}/indexing-status INDEXED or FAILED (OpenFeign)
```

</details>

---

## ✨ Features

| | Customer | Agent | Admin |
|---|:---:|:---:|:---:|
| Create tickets and follow the conversation | ✅ | ✅ | ✅ |
| Agent queue, assignment, status workflow (`OPEN → IN_PROGRESS → SOLVED`) | | ✅ | ✅ |
| AI triage: category, priority (`LOW / MEDIUM / HIGH`), suggested reply | | ✅ | ✅ |
| AI assistant chat grounded in tickets + knowledge base | | ✅ | ✅ |
| Operations briefing (backlog hotspots, workload, KPIs) | | ✅ | ✅ |
| Knowledge-base upload and indexing monitor | | | ✅ |

---

## 🚀 Getting started

### Prerequisites

- **JDK 21** (Maven wrappers are included in every module)
- **Docker** + Docker Compose
- **Node.js 18+** (or Bun) for the frontend
- An **Anthropic API key**

### 1. Configure secrets

Create `infra/.env` (used by Docker Compose and the services):

```dotenv
RUSTFS_ACCESS_KEY=change-me
RUSTFS_SECRET_KEY=change-me-too
RUSTFS_ENDPOINT=http://localhost:9010
RUSTFS_BUCKET=helpdesk-documents
```

Export the AI key in the shell that runs `ai-service`:

```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

### 2. Start the infrastructure

```bash
cd infra
docker compose up -d
```

| Container | URL |
|---|---|
| PostgreSQL (`ticket_db`, `document_db`, `ai_db`) | `localhost:5432` |
| RabbitMQ management | http://localhost:15672 (`guest` / `guest`) |
| Qdrant | http://localhost:6333/dashboard |
| RustFS console | http://localhost:9001 |
| Ollama (pulls `nomic-embed-text` automatically) | http://localhost:11434 |
| Keycloak admin | http://localhost:8180 (`admin` / `admin`) |

### 3. Configure Keycloak

In the `helpdesk` realm:

1. Create the clients `helpdesk-ui` (public, PKCE S256, redirect `http://localhost:3000/*`) and `helpdesk-gateway`.
2. Create the realm roles `CUSTOMER`, `AGENT` and `ADMIN`.
3. Create test users and assign them a role.

### 4. Start the services (in this order)

```bash
(cd config_service   && ./mvnw spring-boot:run)   # 8888
(cd discovery_servic && ./mvnw spring-boot:run)   # 8761
(cd gateway_service  && ./mvnw spring-boot:run)   # 8080
(cd ticket-service   && ./mvnw spring-boot:run)   # 8081
(cd document_service && ./mvnw spring-boot:run)   # 8082
(cd ai-service       && ./mvnw spring-boot:run)   # 8083
```

> Run each command in its own terminal. The Config Server must be up before the others start, because every service imports `configserver:http://localhost:8888`.

Build everything at once from the root aggregator:

```bash
mvn clean package
```

### 5. Start the frontend

```bash
cd frontend
npm install
npm run dev     # http://localhost:3000
```

Check the Eureka dashboard at http://localhost:8761: all services should be registered.

---

## 📡 API reference

All endpoints go through the gateway at `http://localhost:8080/api/{service-id}/**` and require `Authorization: Bearer <access_token>`.
Interactive docs (springdoc) are served by each service at `/swagger-ui.html`.

<details>
<summary><b>Ticket Service</b> · <code>/api/ticket-service/api/tickets</code></summary>

| Method | Path | Description |
|---|---|---|
| `POST` | `/` | Create a ticket (publishes `ticket.created`) |
| `GET` | `/` | List tickets (paged, filterable) |
| `GET` | `/{id}` | Ticket details |
| `GET` | `/{id}/messages` | Conversation thread |
| `POST` | `/{id}/reply` | Reply to a ticket |
| `PUT` | `/{id}/status` | Change status |
| `PUT` | `/{id}/assignee` | Assign to an agent |
| `GET` | `/search` | Full-text search with filters |
| `GET` | `/recent` | Most recent tickets |
| `GET` | `/overview` | KPI overview (status / priority / category) |
| `GET` | `/customers/{customerId}/summary` | Customer support history |

</details>

<details>
<summary><b>Document Service</b> · <code>/api/document-service/api/documents</code></summary>

| Method | Path | Description |
|---|---|---|
| `POST` | `/upload` | Upload a document (multipart, ≤ 50 MB; publishes `document.uploaded`) |
| `GET` | `/` | List documents |
| `GET` | `/{id}` | Document metadata |
| `GET` | `/stats` | Indexing statistics |
| `PUT` | `/{id}/indexing-status` | Update indexing status (called by ai-service) |
| `POST` | `/{id}/reindex` | Re-trigger indexing |
| `DELETE` | `/{id}` | Delete a document |

</details>

<details>
<summary><b>AI Service</b> · <code>/api/ai-service/api/ai</code></summary>

| Method | Path | Description |
|---|---|---|
| `POST` | `/chat` | Chat with the helpdesk assistant |
| `GET` | `/chat/{conversationId}` | Conversation history |
| `POST` | `/tickets/{ticketId}/analysis` | Run an AI analysis of a ticket |
| `GET` | `/tickets/{ticketId}/analysis` | Get the latest analysis |
| `POST` | `/operations/briefing` | Generate an operations briefing |
| `GET` | `/operations/briefing` | Get the latest briefing |

</details>

---

## 🤖 AI assistant

The AI Service exposes these **tools** to Claude through Spring AI `@Tool`. Ticket tools call the Ticket Service through OpenFeign and are resolved via Eureka.

| Tool | Source | What it does |
|---|---|---|
| `get_ticket_by_id` | Ticket Service | Live record of a ticket |
| `get_ticket_conversation` | Ticket Service | Full message thread |
| `search_tickets` | Ticket Service | Find similar past incidents |
| `get_customer_ticket_history` | Ticket Service | Customer volume, open tickets, categories |
| `get_recent_tickets` | Ticket Service | Newest tickets across the helpdesk |
| `get_ticket_overview` | Ticket Service | Aggregated KPIs |
| `get_backlog_hotspots` | Ticket Service | Where the unresolved backlog is concentrated |
| `get_agent_workload` | Ticket Service | Queue of an agent or the unclaimed queue |
| `count_tickets` | Ticket Service | Precise counts with filters |
| `search_knowledge_base` | Qdrant | Semantic search over indexed SOPs (RAG) |

| Setting | Value |
|---|---|
| Chat model | `claude-sonnet-4-6` (Anthropic) |
| Embedding model | `nomic-embed-text` via Ollama, 768 dimensions |
| Vector store | Qdrant collection `helpdesk_documents` |
| Document parsing | Apache Tika + `TokenTextSplitter` |

---

## 🗂 Project structure

```text
helpdesk/
├── config_service/        # Spring Cloud Config Server, holds config/*.yml for every service
├── discovery_servic/      # Eureka server
├── gateway_service/       # Spring Cloud Gateway + OAuth2 resource server
├── ticket-service/        # Tickets, messages, KPIs, RabbitMQ publisher/listener
├── document_service/      # SOP uploads, RustFS storage, indexing status
├── ai-service/            # Spring AI: triage, RAG chat, tools, briefings
├── frontend/              # Next.js 14 UI + Keycloak login theme (auth-ui)
├── infra/                 # docker-compose.yml, init-db.sql, Keycloak theme jars
├── docs/                  # architecture.svg (animated) + architecture.drawio (source)
└── pom.xml                # Maven aggregator
```

---

## ⚙️ Configuration

Every service config lives in [`config_service/src/main/resources/config`](config_service/src/main/resources/config). The main environment overrides are:

| Variable | Default | Used by |
|---|---|---|
| `CONFIG_SERVER_URI` | `http://localhost:8888` | all services |
| `KEYCLOAK_ISSUER_URI` | `http://localhost:8180/realms/helpdesk` | gateway |
| `ANTHROPIC_API_KEY` | — | ai-service |
| `ANTHROPIC_MAX_TOKENS` | `16000` | ai-service |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | ai-service |
| `OLLAMA_EMBEDDING_MODEL` | `nomic-embed-text` | ai-service |
| `QDRANT_HOST` / `QDRANT_GRPC_PORT` | `localhost` / `6334` | ai-service |
| `RUSTFS_ENDPOINT` / `RUSTFS_BUCKET` | `http://localhost:9010` / `helpdesk-documents` | document-service, ai-service |
| `RUSTFS_ACCESS_KEY` / `RUSTFS_SECRET_KEY` | — | document-service, ai-service |

> [!WARNING]
> Never commit real API keys or storage credentials. Provide them only through environment variables or `infra/.env`, and keep `.env` in `.gitignore`.

---

## 🎨 Editing the architecture diagram

The diagram is generated as a draw.io file with animated connectors (`flowAnimation=1`).

1. Open [`docs/architecture.drawio`](docs/architecture.drawio) in [Next AI Draw.io](https://next-ai-drawio.jiang.jp) or [diagrams.net](https://app.diagrams.net).
2. Edit it by hand or by chat (for example, *"add a notification service that consumes ticket.triaged"*).
3. Export as **SVG** and replace `docs/architecture.svg`. Animated connectors are kept in the SVG export.

<div align="center">
<sub>Built with Spring Boot, Spring Cloud, Spring AI and Next.js</sub>
</div>
