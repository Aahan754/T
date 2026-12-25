from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from jarvis_agent.inventory import discover_tools


class InventoryTests(unittest.TestCase):
    def test_detects_command_without_executing_it(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            binary = Path(temp) / "kicad-cli"
            marker = Path(temp) / "was_executed"
            binary.write_text(f"#!/bin/sh\ntouch '{marker}'\n")
            binary.chmod(0o755)

            report = discover_tools(path=temp, application_directories=[])
            kicad = next(item for item in report if item["key"] == "kicad")

            self.assertTrue(kicad["available"])
            self.assertEqual(kicad["detection"]["kind"], "command")
            self.assertFalse(marker.exists())

    def test_detects_application_bundle(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            app = Path(temp) / "FreeCAD.app"
            app.mkdir()
            report = discover_tools(path="", application_directories=[temp])
            freecad = next(item for item in report if item["key"] == "freecad")

            self.assertTrue(freecad["available"])
            self.assertEqual(freecad["detection"]["kind"], "application")
            self.assertEqual(freecad["detection"]["value"], str(app.resolve()))

    def test_reports_missing_tools_as_unavailable(self) -> None:
        report = discover_tools(path="", application_directories=[])
        self.assertTrue(report)
        self.assertTrue(all(item["available"] is False or item["detection"] for item in report))


if __name__ == "__main__":
    unittest.main()
