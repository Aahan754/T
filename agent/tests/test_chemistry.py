from __future__ import annotations

import sys
import types
import unittest
from unittest.mock import patch

from jarvis_agent.chemistry import calculate_descriptors


def fake_rdkit(molecule):
    rdkit = types.ModuleType("rdkit")
    chem = types.ModuleType("rdkit.Chem")
    crippen = types.ModuleType("rdkit.Chem.Crippen")
    descriptors = types.ModuleType("rdkit.Chem.Descriptors")
    lipinski = types.ModuleType("rdkit.Chem.Lipinski")
    rd_mol = types.ModuleType("rdkit.Chem.rdMolDescriptors")
    chem.MolFromSmiles = lambda _smiles: molecule
    crippen.MolLogP = lambda _mol: 0.1
    descriptors.MolWt = lambda _mol: 46.07
    lipinski.NumHDonors = lambda _mol: 1
    lipinski.NumHAcceptors = lambda _mol: 1
    lipinski.NumRotatableBonds = lambda _mol: 0
    rd_mol.CalcMolFormula = lambda _mol: "C2H6O"
    rd_mol.CalcTPSA = lambda _mol: 20.23
    rd_mol.CalcNumRings = lambda _mol: 0
    chem.Crippen = crippen
    chem.Descriptors = descriptors
    chem.Lipinski = lipinski
    chem.rdMolDescriptors = rd_mol
    rdkit.Chem = chem
    return {
        "rdkit": rdkit,
        "rdkit.Chem": chem,
        "rdkit.Chem.Crippen": crippen,
        "rdkit.Chem.Descriptors": descriptors,
        "rdkit.Chem.Lipinski": lipinski,
        "rdkit.Chem.rdMolDescriptors": rd_mol,
    }


class FakeMolecule:
    def __init__(self, heavy_atoms=3):
        self.heavy_atoms = heavy_atoms

    def GetNumHeavyAtoms(self):
        return self.heavy_atoms


class ChemistryTests(unittest.TestCase):
    def test_calculates_basic_descriptors(self) -> None:
        with patch.dict(sys.modules, fake_rdkit(FakeMolecule())):
            result = calculate_descriptors("CCO")
        self.assertEqual(result["formula"], "C2H6O")
        self.assertEqual(result["molecular_weight_g_mol"], 46.07)
        self.assertEqual(result["heavy_atoms"], 3)
        self.assertEqual(result["operation"], "molecular_descriptors")
        self.assertEqual(len(result["limitations"]), 3)

    def test_rejects_invalid_structure(self) -> None:
        with patch.dict(sys.modules, fake_rdkit(None)):
            with self.assertRaises(ValueError):
                calculate_descriptors("not a valid structure")

    def test_limits_structure_size(self) -> None:
        with patch.dict(sys.modules, fake_rdkit(FakeMolecule(101))):
            with self.assertRaises(ValueError):
                calculate_descriptors("C" * 101)

    def test_rejects_empty_or_oversized_input(self) -> None:
        with self.assertRaises(ValueError):
            calculate_descriptors(" ")
        with self.assertRaises(ValueError):
            calculate_descriptors("C" * 1001)

    def test_reports_missing_rdkit_dependency(self) -> None:
        blocked = {"rdkit": None, "rdkit.Chem": None}
        with patch.dict(sys.modules, blocked):
            with self.assertRaises(RuntimeError):
                calculate_descriptors("CCO")


if __name__ == "__main__":
    unittest.main()
