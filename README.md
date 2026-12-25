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

1. Clone the repository and enter it.
2. Install dependencies: `npm install`.
3. Copy `.dev.vars.example` to `.dev.vars`.
4. Generate a token with `npm run token`, then paste it into `.dev.vars` as `JARVIS_API_TOKEN=...`.
5. Initialize the local D1 database: `npm run db:local`.
6. Start the app: `npm run dev`.
7. Open the local URL printed by Wrangler and paste the same token into Settings.

The checked-in D1 ID is a local-development placeholder. You do **not** need to create a Cloudflare account or remote database to run the local prototype.

### Optional Cloudflare deployment

1. Sign in with `npx wrangler login`.
2. Create a D1 database: `npx wrangler d1 create t-jarvis`.
3. Replace the placeholder `database_id` in `wrangler.toml` with the ID returned by Wrangler.
4. Apply the schema: `npm run db:remote`.
5. Set the production token: `npx wrangler secret put JARVIS_API_TOKEN`.
6. Deploy: `npm run deploy`.

Cloudflare free quotas and product terms can change. This project does not enable paid fallbacks or automatic plan upgrades. Check current account limits before deploying.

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
6. Mechanical CAD prototype: in-browser parametric primitive editor with orbit/zoom, editable dimensions/transforms, JSON project save/load, STL mesh export and OpenSCAD source export. Next CAD milestones: FreeCAD adapter, sketches, constraints, boolean operations, feature history, assemblies, STEP export and verified print preparation. A new FreeCAD macro export generates native Part features from the browser model and lets FreeCAD save FCStd, STEP and STL files. Run the downloaded `.FCMacro` inside FreeCAD; the browser does not launch or control FreeCAD. Sketches, constraints, extrude/revolve/pocket features, booleans, fillets/chamfers, feature history and assemblies remain planned.\n7. Engineering adapters: KiCad, OpenFOAM, ngspice, CalculiX, ParaView and Creality-compatible print bridge.
8. Safe computational chemistry adapters (RDKit, Cantera, DWSIM) for virtual modeling and data analysis only.

See [ARCHITECTURE.md](ARCHITECTURE.md) and [SECURITY.md](SECURITY.md).
