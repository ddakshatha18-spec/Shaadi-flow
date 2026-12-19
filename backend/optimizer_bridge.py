"""Bridge between FastAPI (Person 3) and OR-Tools optimizer (Person 2)."""
from typing import List, Dict, Any, Optional

try:
    import optimizer as _optimizer
except ImportError:
    _optimizer = None


def call_optimize_seating(
    guests: List[Dict[str, Any]],
    tables: List[Dict[str, Any]],
    existing_assignments: Optional[List[Dict[str, Any]]] = None,
    time_limit_seconds: float = 60,
    optimization_run: Optional[int] = None,
) -> Dict[str, Any]:
    if _optimizer is not None and hasattr(_optimizer, "optimize_seating"):
        return _optimizer.optimize_seating(
            guests,
            tables,
            existing_assignments=existing_assignments,
            time_limit_seconds=time_limit_seconds,
            optimization_run=optimization_run,
        )

    return {
        "status": "INVALID",
        "assignments": [],
        "objective_score": None,
        "changes": [],
        "diagnostics": ["Person 2 optimizer module (optimizer.py) could not be imported."],
        "excluded_guest_ids": [],
        "wall_time_seconds": 0.0,
    }


def call_add_rsvp(
    new_guest: Dict[str, Any],
    existing_guests: List[Dict[str, Any]],
    tables: List[Dict[str, Any]],
    previous_assignments: Optional[List[Dict[str, Any]]] = None,
    time_limit_seconds: float = 60,
    optimization_run: Optional[int] = None,
) -> Dict[str, Any]:
    """
    Call Person 2's add_rsvp.
    IMPORTANT: `existing_guests` must NOT already contain `new_guest`
    because `optimizer.add_rsvp` appends `new_guest` internally.
    """
    if _optimizer is not None and hasattr(_optimizer, "add_rsvp"):
        return _optimizer.add_rsvp(
            new_guest,
            existing_guests,
            tables,
            previous_assignments or [],
            time_limit_seconds=time_limit_seconds,
            optimization_run=optimization_run,
        )

    return {
        "status": "INVALID",
        "assignments": [],
        "objective_score": None,
        "changes": [],
        "diagnostics": ["Person 2 add_rsvp function (optimizer.py) could not be imported."],
        "excluded_guest_ids": [],
        "wall_time_seconds": 0.0,
    }
