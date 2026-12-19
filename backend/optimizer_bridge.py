from typing import List, Dict, Any, Optional
import importlib.util
import sys
from pathlib import Path

def _load_solver():
    """Try to import Person 2's optimizer module."""
    possible_paths = [
        Path(__file__).parent / "solver.py",
        Path(__file__).parent / "optimizer.py",
        Path(__file__).parent.parent / "optimizer" / "solver.py",
        Path(__file__).parent.parent / "person2" / "solver.py",
    ]
    
    for path in possible_paths:
        if path.exists():
            spec = importlib.util.spec_from_file_location("solver", path)
            module = importlib.util.module_from_spec(spec)
            sys.modules["solver"] = module
            spec.loader.exec_module(module)
            return module
    return None


solver = _load_solver()


def call_optimize_seating(guests: List[Dict], tables: List[Dict]) -> Dict[str, Any]:
    if solver and hasattr(solver, "optimize_seating"):
        return solver.optimize_seating(guests, tables)
    
    # Fallback mock (so frontend can still integrate)
    return {
        "status": "FEASIBLE",
        "assignments": [],
        "objective_score": 0.0,
        "changes": [],
        "diagnostics": ["Optimizer module not found – using placeholder"],
        "excluded_guest_ids": []
    }


def call_add_rsvp(new_guest: Dict, guests: List[Dict], tables: List[Dict], previous_assignments: List[Dict]) -> Dict[str, Any]:
    if solver and hasattr(solver, "add_rsvp"):
        return solver.add_rsvp(new_guest, guests, tables, previous_assignments)
    
    return {
        "status": "FEASIBLE",
        "assignments": previous_assignments,
        "objective_score": 0.0,
        "changes": [],
        "diagnostics": ["add_rsvp not available – placeholder"],
        "excluded_guest_ids": []
    }