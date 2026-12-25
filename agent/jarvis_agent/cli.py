"""Command-line entry point for the local JARVIS agent."""
from __future__ import annotations

import argparse
import json
import platform
import sys

from . import __version__
from .inventory import discover_tools


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="jarvis-agent",
        description="Inspect this computer's engineering-tool availability (read-only).",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)
    doctor = subparsers.add_parser("doctor", help="List detected engineering applications.")
    doctor.add_argument("--json", action="store_true", dest="as_json", help="Print machine-readable JSON.")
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
    return 2


if __name__ == "__main__":
    sys.exit(main())
