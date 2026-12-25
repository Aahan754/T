"""Read-only discovery of engineering applications installed on this device.

This module never launches discovered applications or executes engineering jobs.
"""
from __future__ import annotations

import importlib.util
import os
import shutil
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Iterable


@dataclass(frozen=True)
class ToolProbe:
    key: str
    label: str
    category: str
    commands: tuple[str, ...] = ()
    applications: tuple[str, ...] = ()
    python_modules: tuple[str, ...] = ()


PROBES: tuple[ToolProbe, ...] = (
    ToolProbe("kicad", "KiCad", "pcb", ("kicad-cli",), ("KiCad.app", "KiCad/KiCad.app")),
    ToolProbe("freecad", "FreeCAD", "mechanical_cad", ("FreeCAD", "freecad"), ("FreeCAD.app",)),
    ToolProbe("openscad", "OpenSCAD", "mechanical_cad", ("openscad",), ("OpenSCAD.app",)),
    ToolProbe("openfoam", "OpenFOAM", "cfd", ("foamVersion", "simpleFoam")),
    ToolProbe("paraview", "ParaView", "visualization", ("paraview",), ("ParaView.app",)),
    ToolProbe("ngspice", "ngspice", "circuit_simulation", ("ngspice",)),
    ToolProbe("calculix", "CalculiX", "structural_simulation", ("ccx",)),
    ToolProbe("elmer", "Elmer FEM", "structural_simulation", ("ElmerSolver",)),
    ToolProbe("creality_print", "Creality Print", "slicer", (), ("Creality Print.app",)),
    ToolProbe("orcaslicer", "OrcaSlicer", "slicer", ("OrcaSlicer", "orcaslicer"), ("OrcaSlicer.app",)),
    ToolProbe("cura", "UltiMaker Cura", "slicer", ("cura",), ("UltiMaker-Cura.app", "Cura.app")),
    ToolProbe("dwsim", "DWSIM", "process_simulation", (), ("DWSIM.app",)),
    ToolProbe("avogadro", "Avogadro", "molecular_modeling", ("avogadro",), ("Avogadro.app",)),
    ToolProbe("rdkit", "RDKit", "cheminformatics", python_modules=("rdkit",)),
    ToolProbe("cantera", "Cantera", "chemical_modeling", python_modules=("cantera",)),
)


def _find_command(command: str, path: str | None) -> str | None:
    return shutil.which(command, path=path)


def _find_application(name: str, directories: Iterable[Path]) -> str | None:
    for directory in directories:
        candidate = directory / name
        if candidate.is_dir():
            return str(candidate.resolve())
    return None


def _module_available(module: str) -> bool:
    try:
        return importlib.util.find_spec(module) is not None
    except (ImportError, ValueError, ModuleNotFoundError):
        return False


def discover_tools(
    *,
    path: str | None = None,
    application_directories: Iterable[str | Path] | None = None,
) -> list[dict[str, object]]:
    """Return installed-tool facts without executing the tools.

    Optional paths make the discovery deterministic and testable. On macOS,
    common system and per-user Applications folders are searched by default.
    """
    if application_directories is None:
        home = Path.home()
        app_dirs = (
            Path("/Applications"),
            Path("/System/Applications"),
            home / "Applications",
        )
    else:
        app_dirs = tuple(Path(item).expanduser() for item in application_directories)

    resolved_path = os.environ.get("PATH", "") if path is None else path
    results: list[dict[str, object]] = []
    for probe in PROBES:
        command_path = next(
            (found for command in probe.commands if (found := _find_command(command, resolved_path))),
            None,
        )
        app_path = next(
            (found for app in probe.applications if (found := _find_application(app, app_dirs))),
            None,
        )
        module = next((name for name in probe.python_modules if _module_available(name)), None)
        available = bool(command_path or app_path or module)
        results.append({
            "key": probe.key,
            "label": probe.label,
            "category": probe.category,
            "available": available,
            "detection": (
                {"kind": "command", "value": command_path} if command_path else
                {"kind": "application", "value": app_path} if app_path else
                {"kind": "python_module", "value": module} if module else None
            ),
        })
    return results
