from __future__ import annotations

import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from jarvis_agent.kicad import run_rule_check


class KiCadAdapterTests(unittest.TestCase):
    def test_runs_erc_without_shell_and_writes_report(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            project = root / "control.kicad_sch"
            report = root / "erc.json"
            project.write_text("(kicad_sch)")
            def fake_run(command, **kwargs):
                output_index = command.index("--output") + 1
                Path(command[output_index]).write_text('{"violations": []}')
                return SimpleNamespace(returncode=0, stdout="ERC finished", stderr="")
            with patch("jarvis_agent.kicad.find_kicad_cli", return_value="/mock/kicad-cli"), patch(
                "jarvis_agent.kicad.subprocess.run", side_effect=fake_run
            ) as runner:
                result = run_rule_check("erc", project, report)
            self.assertEqual(result["status"], "completed")
            self.assertTrue(report.is_file())
            command = runner.call_args.args[0]
            self.assertEqual(command[:3], ["/mock/kicad-cli", "sch", "erc"])
            self.assertIn("--severity-all", command)
            self.assertNotIn("--save-board", command)
            self.assertFalse(runner.call_args.kwargs["shell"])

    def test_runs_pcb_drc(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            project = root / "board.kicad_pcb"
            report = root / "drc.json"
            project.write_text("(kicad_pcb)")
            def fake_run(command, **kwargs):
                Path(command[command.index("--output") + 1]).write_text('{"violations": []}')
                return SimpleNamespace(returncode=0, stdout="", stderr="")
            with patch("jarvis_agent.kicad.find_kicad_cli", return_value="/mock/kicad-cli"), patch(
                "jarvis_agent.kicad.subprocess.run", side_effect=fake_run
            ) as runner:
                result = run_rule_check("drc", project, report)
            self.assertEqual(result["status"], "completed")
            self.assertEqual(runner.call_args.args[0][1:3], ["pcb", "drc"])

    def test_refuses_to_overwrite_existing_report(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            project = root / "control.kicad_sch"
            report = root / "erc.json"
            project.write_text("(kicad_sch)")
            report.write_text("keep")
            with patch("jarvis_agent.kicad.subprocess.run") as runner:
                with self.assertRaises(FileExistsError):
                    run_rule_check("erc", project, report)
                runner.assert_not_called()
            self.assertEqual(report.read_text(), "keep")

    def test_rejects_wrong_project_extension(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            project = Path(temp) / "board.kicad_pcb"
            report = Path(temp) / "erc.json"
            project.write_text("(kicad_pcb)")
            with self.assertRaises(ValueError):
                run_rule_check("erc", project, report)

    def test_rejects_unknown_check(self) -> None:
        with self.assertRaises(ValueError):
            run_rule_check("fabricate", "missing", "report.json")


if __name__ == "__main__":
    unittest.main()
