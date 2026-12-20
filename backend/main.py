
from fastapi import FastAPI, Depends, HTTPException, status, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from database import engine, get_db, Base
from models import Guest, SeatingAssignment
from schemas import (
    GuestOut, GuestUpdate, GuestCreate,
    OptimizeRequest, OptimizeResponse, AssignmentOut,
    LateRSVPRequest, TableIn
)
from guest_generator import generate_guests
from optimizer_bridge import call_optimize_seating, call_add_rsvp
from auth import verify_cognito_token

Base.metadata.create_all(bind=engine)

app = FastAPI(title="HICC Smart Seating API", version="1.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],   # ← explicit, not "*"
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------- Existing Guest / RSVP / Check-in endpoints remain unchanged ----------
# (keep all your previous endpoints exactly as they are)


# ---------- Helper: convert DB guest → optimizer format ----------
def guest_to_optimizer(g: Guest) -> dict:
    return {
        "id": str(g.id),
        "name": g.name,
        "email": g.email,
        "phone": g.phone,
        "family_id": g.family_id or "",
        "age_group": g.age_group or "adult",
        "accessibility": g.accessibility or "none",
        "comfort_pref": g.comfort_pref or "any",
        "dietary": g.dietary or "none",
        "rsvp_status": g.rsvp_status,
        "checked_in": g.checked_in,
        "table_id": str(g.table_id) if g.table_id else None,
        "seat_number": g.seat_number
    }


def get_next_optimization_run(db: Session) -> int:
    last = db.query(SeatingAssignment).order_by(
        SeatingAssignment.optimization_run.desc()
    ).first()

    return (last.optimization_run + 1) if last else 1


def persist_assignments(db: Session, result: dict, run_id: int):
    """Save optimizer assignments into seating_assignments + update guests."""

    for asg in result.get("assignments", []):
        guest_id = int(asg.get("guest_id") or asg.get("guestId"))
        table_id = str(asg.get("table_id") or asg.get("tableId"))
        seat = int(asg.get("seat_number") or asg.get("seatNumber"))

        # Update guest
        guest = db.query(Guest).filter(Guest.id == guest_id).first()
        if guest:
            guest.table_id = int(table_id) if table_id.isdigit() else None
            guest.seat_number = seat

        # Record history
        record = SeatingAssignment(
            guest_id=guest_id,
            table_id=table_id,
            seat_number=seat,
            optimization_run=run_id
        )
        db.add(record)

    db.commit()


# ---------- MAIN OPTIMIZE ENDPOINT (COGNITO PROTECTED) ----------
@app.post("/optimize", response_model=OptimizeResponse, tags=["Optimizer"])
def run_optimization(
    payload: OptimizeRequest,
    db: Session = Depends(get_db),
    user=Depends(verify_cognito_token)
):
    # 1. Get confirmed guests
    confirmed = db.query(Guest).filter(
        Guest.rsvp_status == "confirmed"
    ).all()

    if not confirmed:
        raise HTTPException(
            status_code=400,
            detail="No confirmed guests to seat"
        )

    guests_payload = [guest_to_optimizer(g) for g in confirmed]

    # 2. Tables come from request
    tables_payload = [t.model_dump() for t in payload.tables]

    # 3. Call Person 2 optimizer
    result = call_optimize_seating(guests_payload, tables_payload)

    # 4. Persist
    run_id = get_next_optimization_run(db)

    for a in result.get("assignments", []):
        a["optimization_run"] = run_id

    persist_assignments(db, result, run_id)

    # 5. Normalize response
    assignments = []

    for a in result.get("assignments", []):
        assignments.append(
            AssignmentOut(
                guest_id=str(a.get("guest_id") or a.get("guestId")),
                table_id=str(a.get("table_id") or a.get("tableId")),
                seat_number=int(a.get("seat_number") or a.get("seatNumber")),
                optimization_run=run_id
            )
        )

    return OptimizeResponse(
        status=result.get("status", "UNKNOWN"),
        assignments=assignments,
        objective_score=float(result.get("objective_score", 0)),
        changes=result.get("changes", []),
        diagnostics=result.get("diagnostics", []),
        excluded_guest_ids=result.get("excluded_guest_ids", []),
        message="Optimization completed and assignments persisted"
    )


# ---------- LATE RSVP + RE-OPTIMIZE ----------
@app.post("/guests/late-rsvp", response_model=OptimizeResponse, tags=["RSVP"])
def late_rsvp(
    payload: LateRSVPRequest,
    db: Session = Depends(get_db)
):
    # 1. Create the new guest as confirmed
    new_guest = Guest(
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        family_id=payload.family_id,
        age_group=payload.age_group,
        accessibility=payload.accessibility,
        comfort_pref=payload.comfort_pref,
        dietary=payload.dietary,
        rsvp_status="confirmed",
        checked_in=False
    )

    db.add(new_guest)
    db.commit()
    db.refresh(new_guest)

    # 2. Prepare data for add_rsvp
    all_confirmed = db.query(Guest).filter(
        Guest.rsvp_status == "confirmed"
    ).all()

    guests_payload = [guest_to_optimizer(g) for g in all_confirmed]
    tables_payload = [t.model_dump() for t in payload.tables]

    # Previous assignments
    prev_asgs = db.query(SeatingAssignment).order_by(
        SeatingAssignment.optimization_run.desc()
    ).limit(500).all()

    previous_assignments = [
        {
            "guest_id": str(a.guest_id),
            "table_id": a.table_id,
            "seat_number": a.seat_number,
            "optimization_run": a.optimization_run
        }
        for a in prev_asgs
    ]

    new_guest_dict = guest_to_optimizer(new_guest)

    # 3. Call Person 2's add_rsvp
    result = call_add_rsvp(
        new_guest_dict,
        guests_payload,
        tables_payload,
        previous_assignments
    )

    # 4. Persist new run
    run_id = get_next_optimization_run(db)

    for a in result.get("assignments", []):
        a["optimization_run"] = run_id

    persist_assignments(db, result, run_id)

    assignments = []

    for a in result.get("assignments", []):
        assignments.append(
            AssignmentOut(
                guest_id=str(a.get("guest_id") or a.get("guestId")),
                table_id=str(a.get("table_id") or a.get("tableId")),
                seat_number=int(a.get("seat_number") or a.get("seatNumber")),
                optimization_run=run_id
            )
        )

    return OptimizeResponse(
        status=result.get("status", "UNKNOWN"),
        assignments=assignments,
        objective_score=float(result.get("objective_score", 0)),
        changes=result.get("changes", []),
        diagnostics=result.get("diagnostics", []),
        excluded_guest_ids=result.get("excluded_guest_ids", []),
        message=f"Late RSVP for {new_guest.name} processed and seating updated"
    )
# ---------- Constraints ----------
@app.get("/guests/constraints", response_model=List[GuestConstraintOut], tags=["Constraints"])
def list_constraints(db: Session = Depends(get_db)):
    return db.query(GuestConstraint).all()


@app.post("/guests/constraints", response_model=GuestConstraintOut, tags=["Constraints"])
def create_constraint(payload: GuestConstraintCreate, db: Session = Depends(get_db)):
    if payload.guest_id == payload.target_guest_id:
        raise HTTPException(400, "Cannot separate a guest from themselves")

    constraint = GuestConstraint(
        guest_id=payload.guest_id,
        target_guest_id=payload.target_guest_id,
        type=payload.type
    )
    db.add(constraint)
    db.commit()
    db.refresh(constraint)
    return constraint


@app.delete("/guests/constraints/{constraint_id}", tags=["Constraints"])
def delete_constraint(constraint_id: int, db: Session = Depends(get_db)):
    constraint = db.query(GuestConstraint).filter(GuestConstraint.id == constraint_id).first()
    if not constraint:
        raise HTTPException(404, "Constraint not found")
    db.delete(constraint)
    db.commit()
    return {"message": "Constraint deleted"}


# ---------- Create single guest ----------
@app.post("/guests", response_model=GuestOut, tags=["Guests"])
def create_guest(payload: GuestCreate, db: Session = Depends(get_db)):
    guest = Guest(**payload.model_dump())
    db.add(guest)
    db.commit()
    db.refresh(guest)
    return guest