"""Safe, task-specific KiCad ERC and DRC wrappers."""
from __future__ import annotations

import shutil
import subprocess
import time
from pathlib import Path
from typing import Any


def find_kicad_cli() -> str:
    """Find KiCad CLI on PATH or in common macOS application bundles."""
    found = shutil.which("kicad-cli")
    if found:
        return found
    home = Path.home()
    candidates = (
        Path("/Applications/KiCad/KiCad.app/Contents/MacOS/kicad-cli"),
        Path("/Applications/KiCad.app/Contents/MacOS/kicad-cli"),
        home / "Applications/KiCad/KiCad.app/Contents/MacOS/kicad-cli",
        home / "Applications/KiCad.app/Contents/MacOS/kicad-cli",
    )
    for candidate in candidates:
        if candidate.is_file():
            return str(candidate.resolve())
    raise FileNotFoundError(
        "kicad-cli was not found. Add KiCad's CLI to PATH or install KiCad in a standard macOS Applications folder."
    )


def run_rule_check(
    check: str,
    project: str | Path,
    report: str | Path,
    *,
    timeout: float = 120.0,
) -> dict[str, Any]:
    """Run only KiCad schematic ERC or PCB DRC and write a new JSON report.

    The input design is never passed any save/refill flags. Existing reports
    are never overwritten, and subprocess is invoked without a shell.
    """
    if check not in {"erc", "drc"}:
        raise ValueError("KiCad check must be 'erc' or 'drc'.")
    if not 1 <= timeout <= 600:
        raise ValueError("KiCad timeout must be between 1 and 600 seconds.")

    project_file = Path(project).expanduser().resolve(strict=True)
    expected_suffix = ".kicad_sch" if check == "erc" else ".kicad_pcb"
    if not project_file.is_file() or project_file.suffix.lower() != expected_suffix:
        raise ValueError(f"{check.upper()} requires an existing {expected_suffix} file.")

    report_file = Path(report).expanduser().resolve()
    if report_file == project_file:
        raise ValueError("Report path cannot be the project file.")
    if report_file.suffix.lower() != ".json":
        raise ValueError("KiCad report path must end in .json.")
    if not report_file.parent.is_dir():
        raise FileNotFoundError("Report directory does not exist.")
    if report_file.exists():
        raise FileExistsError("Report already exists; choose a new path to avoid overwriting it.")

    executable = find_kicad_cli()
    command = [
        executable,
        "sch" if check == "erc" else "pcb",
        check,
        "--format", "json",
        "--severity-all",
        "--output", str(report_file),
        str(project_file),
    ]
    started = time.monotonic()
    try:
        completed = subprocess.run(
            command,
            cwd=str(project_file.parent),
            capture_output=True,
            text=True,
            timeout=timeout,
            check=False,
            shell=False,
        )
    except subprocess.TimeoutExpired as error:
        raise RuntimeError(f"KiCad {check.upper()} exceeded the {timeout:g}s timeout.") from error
    except OSError as error:
        raise RuntimeError(f"Could not start KiCad CLI: {error}") from error

    report_created = report_file.is_file()
    return {
        "tool": "KiCad",
        "check": check.upper(),
        "project": str(project_file),
        "report": str(report_file) if report_created else None,
        "report_created": report_created,
        "exit_code": completed.returncode,
        "duration_ms": round((time.monotonic() - started) * 1000),
        "stdout": (completed.stdout or "")[-2000:],
        "stderr": (completed.stderr or "")[-2000:],
        "status": "completed" if completed.returncode == 0 and report_created else "failed",
    }
