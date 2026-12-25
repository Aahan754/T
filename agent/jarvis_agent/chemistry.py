"""Safe, non-reactive molecular descriptor analysis with optional RDKit."""
from __future__ import annotations

from typing import Any


def calculate_descriptors(smiles: str) -> dict[str, Any]:
    """Calculate basic molecular descriptors; does not model reactions or synthesis."""
    if not isinstance(smiles, str) or not smiles.strip() or len(smiles) > 1000:
        raise ValueError("Provide a non-empty SMILES string of at most 1000 characters.")

    try:
        from rdkit import Chem
        from rdkit.Chem import Crippen, Descriptors, Lipinski, rdMolDescriptors
    except ImportError as error:
        raise RuntimeError("RDKit is not installed in this Python environment.") from error

    molecule = Chem.MolFromSmiles(smiles.strip())
    if molecule is None:
        raise ValueError("RDKit could not parse the supplied molecular structure.")

    heavy_atoms = int(molecule.GetNumHeavyAtoms())
    if heavy_atoms > 100:
        raise ValueError("This prototype limits descriptor calculations to 100 heavy atoms.")

    return {
        "tool": "RDKit",
        "operation": "molecular_descriptors",
        "formula": rdMolDescriptors.CalcMolFormula(molecule),
        "molecular_weight_g_mol": round(float(Descriptors.MolWt(molecule)), 4),
        "estimated_logp": round(float(Crippen.MolLogP(molecule)), 4),
        "topological_polar_surface_area_angstrom2": round(float(rdMolDescriptors.CalcTPSA(molecule)), 4),
        "hydrogen_bond_donors": int(Lipinski.NumHDonors(molecule)),
        "hydrogen_bond_acceptors": int(Lipinski.NumHAcceptors(molecule)),
        "rotatable_bonds": int(Lipinski.NumRotatableBonds(molecule)),
        "heavy_atoms": heavy_atoms,
        "rings": int(rdMolDescriptors.CalcNumRings(molecule)),
        "limitations": [
            "Computed molecular descriptors only; not a toxicity or safety assessment.",
            "Does not predict, design, or provide instructions for chemical reactions or synthesis.",
            "Not a substitute for experimental measurement or expert review.",
        ],
    }
