# Architecture

## Runtime split

- **Cloudflare Worker:** authenticated API, validation, orchestration entry point and static app delivery.
- **D1:** durable records for tasks, reminders, devices and audit events.
- **Local agents (future):** authenticated outbound connections from a Mac to the cloud API. They alone can access local files, CAD applications, simulators and the printer bridge.
- **Browser/PWA:** user interface; no privileged credentials embedded in the bundle.

## Task lifecycle

`queued → in_progress → completed | blocked | cancelled`

A task that needs a local computer must remain queued or become `waiting_for_device` until an authorized agent reports online. A completed state must require a result record from the executor. This prototype only records tasks; it does not execute them.

## Planned engineering adapters

| Domain | Candidate tools | Execution location |
|---|---|---|
| PCB/electronics | KiCad ERC/DRC (implemented), ngspice | Local agent |
| Mechanical CAD | FreeCAD; task-specific CAD plugins | Local agent |
| CFD | OpenFOAM, ParaView | Suitable local workstation |
| Structural simulation | CalculiX, Elmer FEM | Suitable local workstation |
| Fabrication | Creality-compatible bridge and slicer | Local agent; explicit confirmation |
| Chemistry | RDKit molecular descriptors (implemented), Cantera, DWSIM | Virtual analysis only |
| Documentation | BOM, wiring, test and simulation reports | Cloud + local artifacts |

The exact Creality connection method depends on the printer model and firmware. No printer control is enabled in this prototype.

## $0 operating policy

- No paid provider fallback.
- No automatic plan upgrades.
- No hidden cloud execution.
- Add explicit usage limits before enabling model inference.
- If a free quota is exhausted, pause and preserve task state.
- Heavy CFD/CAD workloads are not assumed to fit Cloudflare Workers or the current lightweight Mac.

## Security boundaries

See [SECURITY.md](SECURITY.md). Dashboard APIs use the dashboard bearer token; local-agent heartbeats use a separate per-device token. Fine-grained scopes, token revocation and action approvals remain future work.
