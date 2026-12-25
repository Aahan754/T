# T — JARVIS Prototype

T is the starting point for a cloud-first, $0-target personal engineering assistant.

## Prototype scope

The first vertical slice provides:
- A responsive dashboard served by a Cloudflare Worker.
- Authenticated task creation, listing, and status updates.
- Persistent task and reminder records in Cloudflare D1.
- Device registration with one-time per-device pairing tokens and authenticated local-agent heartbeats.
- Reminder scheduling data (cloud scheduler integration is a later milestone).
- Explicit boundaries between cloud work and work that requires an online local device.

The local agent runs non-destructive KiCad schematic ERC and PCB DRC checks, and it can calculate basic non-reactive molecular descriptors with RDKit. Mechanical CAD execution, CFD, circuit simulation, structural simulation, Creality printing, and broader chemical-process modeling still need task-specific adapters and verification.

## Local engineering agent

The initial local agent is a separate Python package in `agent/`. It currently performs a read-only inventory of installed engineering tools:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e ./agent
jarvis-agent doctor
```

It detects candidate installations for KiCad, FreeCAD, OpenSCAD, OpenFOAM, ParaView, ngspice, CalculiX, Elmer FEM, Creality Print, OrcaSlicer, Cura, RDKit, Cantera, DWSIM and Avogadro. Detection does not prove an application works. The agent can also send an authenticated heartbeat using a per-device pairing token and keep the device online with a foreground watch process. Its KiCad adapter runs only explicit ERC/DRC checks and writes new report files; it does not edit designs, dispatch cloud jobs or control hardware. See [agent/README.md](agent/README.md) for pairing instructions.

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
6. Apply the device-pairing migration: `npm run db:migrate:local` (run once per database, including fresh local databases).
7. Start the app: `npm run dev`.
8. Open the local URL printed by Wrangler and paste the same token into Settings.
9. Open **Devices → Register device** to create a device-specific pairing token. Copy the one-time terminal commands shown by the dashboard and run them in the Mac terminal after installing the local agent.

The checked-in D1 ID is a local-development placeholder. You do **not** need to create a Cloudflare account or remote database to run the local prototype.

### Optional Cloudflare deployment

1. Sign in with `npx wrangler login`.
2. Create a D1 database: `npx wrangler d1 create t-jarvis`.
3. Replace the placeholder `database_id` in `wrangler.toml` with the ID returned by Wrangler.
4. Apply the schema: `npm run db:remote`.
5. Apply the device-pairing migration: `npm run db:migrate:remote` (once per database).
6. Set the production token: `npx wrangler secret put JARVIS_API_TOKEN`.
7. Deploy: `npm run deploy`.

Cloudflare free quotas and product terms can change. This project does not enable paid fallbacks or automatic plan upgrades. Check current account limits before deploying.

## Security notes

- All API routes except `/api/health` require a bearer token.
- The browser stores the token only in session storage.
- Device pairing, foreground heartbeats and explicit local KiCad ERC/DRC checks are implemented. Remote task dispatch/execution, other engineering adapters, printer control and unattended physical actions are not implemented.
- The device-pairing migration must be applied once to every D1 database, whether new or existing.
- Do not expose an unauthenticated deployment to the public internet.
- Physical fabrication and simulation jobs must require explicit approval and report verifiable results.

## Roadmap

1. Cloud task/reminder/device core (this prototype).
2. Real reminder dispatch and push notifications.
3. Local agent foundation (tool inventory, device pairing and heartbeat) is implemented; secure task dispatch and approved tool execution remain planned.
4. Voice input/output and task planning.
5. Software engineering tools.
6. Mechanical CAD prototype: browser-based editable primitives, rectangle and circle sketch-profile tools, extruded preview solids, JSON project save/load, STL and OpenSCAD export, plus a FreeCAD macro that creates native Sketcher profile objects and Part Extrusion features and exports FCStd/STEP/STL. Exported FreeCAD rectangle and circle sketches receive geometric and dimensional constraints; the browser does not yet have an interactive constraint solver. Revolve/pocket, booleans, fillets/chamfers, feature-history editing, assemblies and verified print preparation remain planned. Run the downloaded `.FCMacro` inside FreeCAD; the browser does not launch or control FreeCAD.
7. Engineering adapters: KiCad ERC/DRC is implemented; OpenFOAM, ngspice, CalculiX, ParaView and the Creality-compatible print bridge remain planned.
8. Safe computational chemistry: RDKit molecular descriptors are implemented; broader virtual process/property analysis remains planned.
8. Safe computational chemistry adapters (RDKit, Cantera, DWSIM) for virtual modeling and data analysis only.

See [ARCHITECTURE.md](ARCHITECTURE.md) and [SECURITY.md](SECURITY.md).
