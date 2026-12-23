# MCP AI Workspace

A web workspace where you connect [MCP](https://modelcontextprotocol.io) servers and work with their tools through an AI assistant. The assistant picks the tools, you approve each call, and the app shows every step and result in real time.

![Chat with an approved tool call and the execution timeline](docs/screenshot.png)

**What you can do**

- Connect several MCP servers at once, over HTTP or as local processes
- Browse tools and run them by hand through forms generated from their schemas
- Chat with a local model (Ollama) or a cloud model (any OpenAI-compatible API)
- Approve or reject tool calls, mark tools as trusted or blocked
- Follow the execution timeline and inspect results as JSON, tables, Markdown or code

**Built with** React, TypeScript, Tailwind CSS, Zustand, TanStack Query, Fastify, PostgreSQL, Prisma, the MCP SDK, Nx and Docker.

## Quick start

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/), [Node.js 22+](https://nodejs.org), pnpm 9 (`npm i -g pnpm@9`) and [Ollama](https://ollama.com). Ollama is optional if you only use a cloud model.

Start Docker Desktop, download the local model once, then choose one of the two options. Run all commands from the project root.

```bash
ollama pull qwen2.5:7b
```

### Option 1: everything in Docker

```bash
pnpm docker:up
```

Open http://localhost:8080. Stop with `pnpm docker:down`, your data is kept.

### Option 2: local development

First run:

```bash
pnpm install
cp apps/api/.env.example apps/api/.env
pnpm db:up
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open http://localhost:4200. Next time only `pnpm db:up` and `pnpm dev` are needed.

### First steps in the app

1. Sign in with the demo account: `demo@local.dev` / `demo12345`.
2. Open **Servers**: Demo Tools and Filesystem are already connected.
3. Open **Chats**, start a conversation and send `Show my high priority tasks`.
4. Press **Approve** and watch the result in the chat and in the **Timeline**.

The first answer of a local model can take a few minutes on a CPU, later ones are much faster.

### Optional: cloud models

1. Create a key at https://openrouter.ai/keys.
2. Set `CLOUD_LLM_API_KEY=...` in `apps/api/.env`, or in a `.env` file next to `docker-compose.yml` for Docker. Never put it into `.env.example`, that file is committed.
3. Restart the app and choose a cloud model in the chat header.

### If something does not start

| Problem | What to do |
| --- | --- |
| `Cannot connect to the Docker daemon` or a `dockerDesktopLinuxEngine` error | Start Docker Desktop and wait until it is running |
| The model badge says **Offline** | Start Ollama |
| The model badge says **Not installed** | Run `ollama pull qwen2.5:7b` |
| The model badge says **No API key** | Set `CLOUD_LLM_API_KEY` and restart, or choose a local model |
| Port 3000, 4100, 4200, 5432 or 8080 is in use | Stop the program that uses it |

## Features

| Area | What is implemented |
| --- | --- |
| MCP servers | Add, edit, remove, connect, disconnect and reconnect servers over stdio or Streamable HTTP (with SSE fallback). Live status, capabilities, server info, stderr diagnostics, automatic reconnect with exponential backoff, several servers at once |
| Discovery | Tools and resources grouped by server, search, filters by server and permission, input schema viewer, resource reader |
| Dynamic UI | Forms generated from JSON Schema (strings, numbers, integers, booleans, enums, arrays, nested objects, raw JSON fields, nullable unions, constraints) plus a raw JSON mode |
| Manual execution | Run any tool, see progress, cancel, retry, duration and history of recent runs |
| AI assistant | Local or cloud model selection, streaming answers, conversation context, multiple conversations, the model selects tools from every connected server |
| Approvals | Every AI tool call waits for approval unless the tool is trusted. Approve, reject, "always allow", per-tool and per-server policies (ask, trusted, blocked) |
| Timeline | Request → AI response → tool selection → approval → tool call → result → AI response → run summary, including retries, errors and durations |
| Results | JSON tree, sortable tables (JSON arrays and CSV), Markdown with code highlighting, images, expandable sections, copy and download |
| Workspace | Sidebar (chats, servers, tools), chat, timeline, inspector, resizable panels, several named workspaces with their own conversations and saved layout |
| Conversations | Create, rename, delete, full-text search in titles and messages, history stored in PostgreSQL, drafts kept locally |
| Reliability | Typed API errors, retry policies, SSE reconnect with session refresh, runs and executions interrupted by a restart are marked and can be resumed, error boundaries per panel |
| Authentication | Local accounts, argon2, rotating refresh tokens in httpOnly cookies, user-scoped data |

## Project structure

```
apps/
  api/                  Fastify API
    prisma/             schema, migrations, seed
    src/
      config/           env validation
      common/           errors, security helpers
      plugins/          config, prisma, auth, error handler, DI container
      modules/
        auth/           local auth, token rotation
        mcp/            connection manager, transports, server CRUD
        tools/          tool catalog, permissions, resources
        executions/     tool execution lifecycle, approvals
        conversations/  conversations, messages, runs
        llm/            local and cloud providers, LLM client
        agent/          agent loop, tool binding, message history
        workspaces/     workspace sessions and layout
        events/         event bus and SSE stream
  demo-mcp/             demo MCP server (HTTP and stdio) used for demos and tests
  web/                  React SPA
    src/
      app/              providers, router, global styles
      pages/            route-level screens
      layouts/          page shells
      widgets/          sidebar and right panel compositions
      features/         auth, chat, mcp-servers, tool-explorer, timeline, workspaces, realtime, theme
      entities/         execution and result building blocks
      shared/           http client, SSE client, cache updaters, schema form, ui kit, stores
  web-e2e/              Playwright end-to-end tests
libs/
  shared/               zod schemas, DTOs and event types shared by api and web
```

Every feature follows the same split: `api/` holds services and query hooks, `model/` holds state and business logic, `ui/` holds components that only render.

## Model settings

The selector in the chat header always offers two groups: local models and cloud models. The choice is stored in the browser and applies to the next message or retry.

- **Local** models come from Ollama. Every installed model appears in the list.
- **Cloud** models need `CLOUD_LLM_API_KEY` in `apps/api/.env`. Without it the models stay visible, the chat explains which variable is missing and sending is blocked. Restart the API after changing the file. The key never leaves the API.

| Variable | Default | Purpose |
| --- | --- | --- |
| `LOCAL_LLM_BASE_URL` | `http://localhost:11434/v1` | Ollama or another local OpenAI-compatible server |
| `LOCAL_LLM_MODEL` | `qwen2.5:7b` | Local model selected by default |
| `CLOUD_LLM_API_KEY` | empty | Key of the cloud provider |
| `CLOUD_LLM_BASE_URL` | `https://openrouter.ai/api/v1` | Any OpenAI-compatible API |
| `CLOUD_LLM_NAME` | `OpenRouter` | Group name in the selector |
| `CLOUD_LLM_MODELS` | see `.env.example` | Comma-separated models offered to users, other models are rejected |

With a cloud model the conversation and tool results are sent to that provider.

## Quality checks

```bash
pnpm typecheck
pnpm lint
pnpm test        # unit tests
pnpm e2e         # Playwright UI tests, requires `pnpm dev`
pnpm e2e:llm     # agent tests against the real model, slow on CPU
```

E2E tests use the installed Microsoft Edge by default. Set `E2E_BROWSER_CHANNEL=chrome` or run `pnpm exec playwright install chromium` to use another browser.

## Notes on local models

- Every connected tool is sent to the model, so the prompt grows with the number of tools. Block tools or whole servers you do not need ("AI access" on the server card) to keep answers fast on CPU.
- The first answer after Ollama loads the model can take a few minutes on CPU. Following requests are much faster.
- Small models sometimes pick the wrong tool or arguments. Approvals and retries are the safety net.

## Security

- stdio servers can only start allowlisted commands (`MCP_STDIO_COMMANDS`, default `npx,node,uvx,python,python3,docker,tsx`).
- Passwords are hashed with argon2, only SHA-256 hashes of refresh tokens are stored, reuse of a revoked refresh token revokes the whole token family.
- All servers, permissions, conversations and executions are scoped to the signed-in user.
