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

The agent provides read-only tool inventory plus authenticated heartbeats to the JARVIS API. Heartbeat is its only cloud action, whether sent once or repeated by the foreground watch command. It does not launch applications, execute shell commands, modify project files, access local credentials, control a printer, or run laboratory equipment. It does not claim that a detected tool has been functionally tested.

Future execution adapters must use task-specific argument schemas, restricted working directories, explicit approval for changes and physical actions, timeouts, audit records, and verifiable output checks. Do not add arbitrary shell execution or autonomous printer/lab operation.
