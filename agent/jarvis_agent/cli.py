"""Command-line entry point for the local JARVIS agent."""
from __future__ import annotations

import argparse
import json
import platform
import sys
import time

from . import __version__
from .inventory import discover_tools
from .cloud import send_heartbeat
from .kicad import run_rule_check
from .chemistry import calculate_descriptors


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="jarvis-agent",
        description="Inspect local engineering tools or keep this device connected to JARVIS.",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)
    doctor = subparsers.add_parser("doctor", help="List detected engineering applications.")
    doctor.add_argument("--json", action="store_true", dest="as_json", help="Print machine-readable JSON.")
    heartbeat = subparsers.add_parser("heartbeat", help="Send one device heartbeat.")
    heartbeat.add_argument("--timeout", type=float, default=10.0, help="Network timeout in seconds (1–60).")
    watch = subparsers.add_parser("watch", help="Keep this device online while this command runs.")
    watch.add_argument("--interval", type=float, default=45.0, help="Heartbeat interval in seconds (15–300).")
    kicad = subparsers.add_parser("kicad", help="Run a non-destructive KiCad design check.")
    kicad_checks = kicad.add_subparsers(dest="kicad_check", required=True)
    for check in ("erc", "drc"):
        command = kicad_checks.add_parser(check, help=f"Run KiCad {check.upper()}.")
        command.add_argument("--project", required=True, help="Input .kicad_sch or .kicad_pcb file.")
        command.add_argument("--report", required=True, help="New JSON report path; existing files are never overwritten.")
        command.add_argument("--timeout", type=float, default=120.0, help="Maximum runtime in seconds (1–600).")
    chemistry = subparsers.add_parser("chemistry", help="Compute non-reactive molecular descriptors.")
    chemistry_commands = chemistry.add_subparsers(dest="chemistry_command", required=True)
    describe = chemistry_commands.add_parser("describe", help="Calculate basic RDKit descriptors for a supplied structure.")
    describe.add_argument("--smiles", required=True, help="Molecular structure in SMILES notation.")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    if args.command == "doctor":
        report = {
            "agent_version": __version__,
            "platform": platform.platform(),
            "python": platform.python_version(),
            "mode": "read_only_inventory",
            "tools": discover_tools(),
            "safety": {
                "executes_tools": False,
                "modifies_files": False,
                "connects_to_cloud": False,
                "starts_printer_jobs": False,
            },
        }
        if args.as_json:
            print(json.dumps(report, indent=2))
        else:
            print(f"JARVIS local agent {__version__} — read-only inventory")
            print(f"Device: {report['platform']} · Python {report['python']}")
            for tool in report["tools"]:
                state = "FOUND" if tool["available"] else "not found"
                detail = tool["detection"]["value"] if tool["detection"] else ""
                print(f"{state:9} {tool['label']:<20} {detail}")
            print("No applications were launched and no files were changed.")
        return 0
    if args.command == "heartbeat":
        try:
            result = send_heartbeat(timeout=args.timeout)
        except (ValueError, RuntimeError) as error:
            print(f"Heartbeat failed: {error}", file=sys.stderr)
            return 1
        print(f"Heartbeat accepted for device {result.get('device_id', 'unknown')}.")
        return 0
    if args.command == "watch":
        if not 15 <= args.interval <= 300:
            print("Heartbeat interval must be between 15 and 300 seconds.", file=sys.stderr)
            return 1
        try:
            result = send_heartbeat()
            print(f"Device {result.get('device_id', 'unknown')} is online. Heartbeat every {args.interval:g}s; press Ctrl+C to stop.")
            while True:
                time.sleep(args.interval)
                try:
                    send_heartbeat()
                except (ValueError, RuntimeError) as error:
                    print(f"Heartbeat retry: {error}", file=sys.stderr)
        except (ValueError, RuntimeError) as error:
            print(f"Could not start device heartbeat: {error}", file=sys.stderr)
            return 1
        except KeyboardInterrupt:
            print("JARVIS device heartbeat stopped.")
            return 0
    if args.command == "kicad":
        try:
            result = run_rule_check(args.kicad_check, args.project, args.report, timeout=args.timeout)
        except (OSError, ValueError, RuntimeError) as error:
            print(f"KiCad check failed: {error}", file=sys.stderr)
            return 1
        print(json.dumps(result, indent=2))
        return 0 if result["status"] == "completed" else 1
    if args.command == "chemistry" and args.chemistry_command == "describe":
        try:
            result = calculate_descriptors(args.smiles)
        except (ValueError, RuntimeError) as error:
            print(f"Chemistry analysis failed: {error}", file=sys.stderr)
            return 1
        print(json.dumps(result, indent=2))
        return 0
    return 2


if __name__ == "__main__":
    sys.exit(main())
