# EntryEnvoy-Bot / BEACON-2 Command System

## Project Overview

A fully integrated Discord bot system (BEACON-2 / EntryEnvoy) with an Express API backend and React/Vite admin dashboard.

## Architecture

### Artifacts

| Artifact | Port | Purpose |
|---|---|---|
| `artifacts/entryenvoydomain` | 22583 | React/Vite admin dashboard (terminal green theme) |
| `artifacts/api-server` | 8080 | Express API server |
| `artifacts/discord-bot` | — | Discord bot (background service, no HTTP port) |

### Libraries

- `lib/db` — Drizzle ORM + PostgreSQL schema
- `lib/api-spec` — OpenAPI spec + codegen
- `lib/api-client-react` — Generated React Query hooks

## Database Schema (lib/db/src/schema/bot.ts)

| Table | Purpose |
|---|---|
| `bot_config` | Per-guild bot configuration (results channel, default role) |
| `enlistments` | Completed enlistments roster |
| `enlistment_sessions` | Active enlistment flows (transient) |
| `lore_docs` | Indexed lore documents for AI responses |
| `whitelist` | Whitelisted users/roles |
| `bot_memory` | Persistent AI memory |
| `message_activity` | Guild message monitoring log |
| `bot_response_configs` | Editable bot response templates |
| `terminal_chats` | Code terminal chat sessions |
| `terminal_messages` | Code terminal chat messages |
| `login_logs` | Dashboard authentication audit log |

## Authentication (Dashboard)

Two hardcoded roles:
- **SENTINEL** — Full access (config, logs, all pages)
- **GUEST** — Limited access (commslink, lore, terminal only)

Credentials are validated in `artifacts/api-server/src/routes/auth/index.ts`.

## API Routes

| Route | Purpose |
|---|---|
| `POST /api/auth/login` | Dashboard authentication |
| `GET /api/bot/status` | Discord bot online status |
| `GET /api/bot/guilds` | List guilds the bot is in |
| `GET /api/bot/guilds/:id/channels` | List text channels |
| `GET /api/bot/guilds/:id/members` | List members |
| `POST /api/bot/guilds/:guildId/channels/:channelId/send` | Broadcast message |
| `POST /api/bot/dm/:userId` | Send direct message |
| `GET /api/bot/enlistments` | All enlistments |
| `GET /api/lore` | List lore docs |
| `GET /api/logs/logins` | Authentication logs |
| `GET /api/config/responses` | Bot response configs |
| `PUT /api/config/responses` | Bulk update configs |
| `PUT /api/config/responses/:key` | Update single config |
| `POST /api/ai/code-terminal` | AI completion (no conversation) |
| `GET /api/terminal/chats` | List code terminal chats |
| `POST /api/terminal/chats` | Create new chat |
| `DELETE /api/terminal/chats/:id` | Delete chat |
| `GET /api/terminal/chats/:id/messages` | Get messages |
| `POST /api/terminal/chats/:id/send` | Send message + get AI reply |

## Discord Bot Commands

- `!enlist @user` / `!invite @user` / `!recruit @user` — Initiate DM enlistment for a user
- Responding to DMs while in session — Enlistment flow (codename → division select → confirm)
- DMs outside session — AI inquiry response using lore + gpt-5-mini

## Bot Configuration Syntax

In `phase2_message`, use `!Option! DivisionName` markers on separate lines to define division options:
```
!Option! Infantry Division
!Option! Intelligence Corps
```

## Environment Variables / Secrets

| Key | Purpose |
|---|---|
| `DISCORD_BOT_TOKEN` | Discord bot authentication |
| `DATABASE_URL` | PostgreSQL connection string |
| `AI_INTEGRATIONS_OPENAI_BASE_URL` | Replit AI integrations (auto-set) |
| `AI_INTEGRATIONS_OPENAI_API_KEY` | Replit AI integrations (auto-set) |
| `SESSION_SECRET` | Express session secret |

## AI Models Used

- `gpt-5-mini` — Discord inquiry responses (cost-efficient)
- `gpt-5.2` — Code Terminal AI (most capable)

## Frontend Pages

| Route | Component | Access |
|---|---|---|
| `/` | Dashboard | All |
| `/commslink` | Commslink (Discord interface) | All |
| `/lore` | Lore Databanks | All |
| `/terminal` | Code Terminal | All |
| `/config` | Configuration | SENTINEL only |
| `/logs` | Access Logs | SENTINEL only |

## Design

- Terminal green (#00ff41) on pure black
- JetBrains Mono font throughout
- Matrix/military aesthetic with scanline effects, glow text
- No rounded corners (radius: 2px)
