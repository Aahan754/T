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

Version 0.1 is **read-only inventory only**. It does not launch applications, execute shell commands, modify project files, connect to Cloudflare, access credentials, control a printer, or run laboratory equipment. It does not claim that a detected tool has been functionally tested.

Future execution adapters must use task-specific argument schemas, restricted working directories, explicit approval for changes and physical actions, timeouts, audit records, and verifiable output checks. Do not add arbitrary shell execution or autonomous printer/lab operation.
