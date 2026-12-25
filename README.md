# T — JARVIS Prototype

T is the starting point for a cloud-first, $0-target personal engineering assistant.

## Prototype scope

The first vertical slice provides:
- A responsive dashboard served by a Cloudflare Worker.
- Authenticated task creation, listing, and status updates.
- Persistent task and reminder records in Cloudflare D1.
- Device registration and heartbeat/status records.
- Reminder scheduling data (cloud scheduler integration is a later milestone).
- Explicit boundaries between cloud work and work that requires an online local device.

The prototype does **not** claim to execute CAD, CFD, PCB design, chemistry experiments, or printer jobs yet. Those require local, task-specific adapters and approval gates.

## Architecture

```text
Browser / iPhone PWA
        |
        v
Cloudflare Worker API ---- D1 (tasks, reminders, devices, audit events)
        |
        +---- Future: Workflows / Durable Objects / notifications
        |
        +---- Authenticated local device agents
                  |
                  +-- CAD / KiCad / simulations / Creality bridge
```

Cloud services are quota-limited. T must fail closed when configuration or quota limits are missing; it must never silently enable paid services or claim an action succeeded without verification.

## Local development

Requirements: Node.js 20+ and npm.

1. Install dependencies: `npm install`
2. Create a D1 database: `npx wrangler d1 create t-jarvis`
3. Copy the returned database ID into `wrangler.toml`.
4. Copy `.dev.vars.example` to `.dev.vars`.
5. Generate a token with `npm run token`, then paste it into `.dev.vars` as `JARVIS_API_TOKEN=...`.
6. Initialize the schema: `npm run db:local`.
7. Start the app: `npm run dev`.
8. Open the local URL printed by Wrangler and paste the same token into Settings.

For deployed use, replace the local placeholder database ID with the real D1 ID, apply the schema remotely with `npm run db:remote`, and set `JARVIS_API_TOKEN` using `npx wrangler secret put JARVIS_API_TOKEN`. Never commit real tokens or `.dev.vars`.

## Security notes

- All API routes except `/api/health` require a bearer token.
- The browser stores the token only in session storage.
- Device actions, file access, printer control, code changes, and external side effects are not implemented in this prototype.
- Do not expose an unauthenticated deployment to the public internet.
- Physical fabrication and simulation jobs must require explicit approval and report verifiable results.

## Roadmap

1. Cloud task/reminder/device core (this prototype).
2. Real reminder dispatch and push notifications.
3. Authenticated Mac device agent with a narrow allowlist.
4. Voice input/output and task planning.
5. Software engineering tools.
6. Engineering adapters: KiCad, FreeCAD, OpenFOAM, ngspice, CalculiX, ParaView and Creality-compatible print bridge.
7. Safe computational chemistry adapters (RDKit, Cantera, DWSIM) for virtual modeling and data analysis only.

See [ARCHITECTURE.md](ARCHITECTURE.md) and [SECURITY.md](SECURITY.md).
