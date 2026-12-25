# JARVIS local engineering agent

This is the local-side foundation for JARVIS. It runs on a Mac or other workstation and inspects the engineering applications available on that device. It is separate from the Cloudflare dashboard and does not run on GitHub.

## Requirements

- Python 3.10 or newer
- No third-party runtime dependencies

## Install

From the repository root:

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -e ./agent
jarvis-agent doctor
```

For machine-readable output:

```sh
jarvis-agent doctor --json
```

You can also run it without installing the console command:

```sh
PYTHONPATH=agent python3 -m jarvis_agent doctor --json
```

## Pair this device with JARVIS

1. In the dashboard, open **Devices → Register device**. The dashboard displays a one-time pairing token; copy it immediately. The server stores only its SHA-256 hash.
2. In the terminal on the Mac, set the Worker origin and token in the current shell:

```sh
export JARVIS_API_URL="https://YOUR-WORKER-ORIGIN"
export JARVIS_AGENT_TOKEN="PASTE_THE_ONE_TIME_TOKEN"
jarvis-agent heartbeat
# Keep the Mac marked online while this foreground process is running:
jarvis-agent watch
```

For local Wrangler development, the URL can be `http://127.0.0.1:8787`. Remote origins must use HTTPS. The CLI reads the token from the environment rather than a command-line argument, avoiding shell-history and process-list exposure. `heartbeat` sends once; `watch` sends every 45 seconds by default and stops with Ctrl+C. It is a foreground process, not a background service or launch-at-login daemon. Keychain storage, task dispatch and tool execution are not implemented yet. If a token is lost, register a new device rather than attempting to recover the original secret.

## KiCad schematic and board checks

The local agent can run KiCad's built-in schematic electrical-rule check (ERC) and PCB design-rule check (DRC). These commands are explicit local actions:

```sh
mkdir -p reports
jarvis-agent kicad erc --project ./hardware/controller.kicad_sch --report ./reports/controller-erc.json
jarvis-agent kicad drc --project ./hardware/controller.kicad_pcb --report ./reports/controller-drc.json
```

Use your actual project paths. The report directory must already exist, and the report file must be new; the agent refuses to overwrite an existing report. It invokes only the fixed KiCad CLI subcommands with argument arrays (no shell), applies a timeout, and does not pass board-save or zone-refill options. The source schematic/board is not intentionally modified. Inspect the report and resolve findings in KiCad; a successful command is not proof that a board is safe or ready to manufacture.

The KiCad CLI syntax follows the official [KiCad command-line documentation](https://docs.kicad.org/master/en/cli/cli.html).

## Non-reactive molecular descriptors

If RDKit is installed, the agent can calculate basic descriptors for a supplied molecular structure:

```sh
jarvis-agent chemistry describe --smiles "O"
```

The output includes formula, molecular weight, estimated logP, polar surface area, hydrogen-bond counts, rotatable bonds and ring count. This is a virtual descriptor calculation only: it does not model reactions, design or explain syntheses, assess toxicity/safety, or provide handling or experimental instructions. RDKit is optional; install it separately in the Python environment if you need this feature.

## What it detects

- PCB: KiCad CLI
- Mechanical CAD: FreeCAD and OpenSCAD
- CFD and visualization: OpenFOAM and ParaView
- Circuit simulation: ngspice
- Structural simulation: CalculiX and Elmer FEM
- Fabrication preparation: Creality Print, OrcaSlicer and Cura
- Virtual chemistry: RDKit, Cantera, DWSIM and Avogadro

Detection is best-effort and depends on PATH, application bundle names and Python modules. A missing result does not prove the software is absent; custom installations may need additional search paths.

## Current safety boundary

The agent provides read-only tool inventory, authenticated heartbeats and explicitly requested KiCad ERC/DRC checks. Heartbeat is its only cloud action. The KiCad adapter launches only the fixed KiCad CLI subcommands with argument arrays; it does not invoke a shell or accept arbitrary commands. It does not edit the source design, access local credentials, control a printer, or run laboratory equipment. It does not claim that a detected tool has been functionally tested.

Future execution adapters must use task-specific argument schemas, restricted working directories, explicit approval for changes and physical actions, timeouts, audit records, and verifiable output checks. Do not add arbitrary shell execution or autonomous printer/lab operation.
