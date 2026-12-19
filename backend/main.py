from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any

from database import engine, get_db, Base
from models import Guest, SeatingAssignment
from schemas import (
    GuestOut,
    GuestUpdate,
    OptimizeRequest,
    OptimizeResponse,
    AssignmentOut,
    LateRSVPRequest,
)
from optimizer_bridge import call_optimize_seating, call_add_rsvp

# Create tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="HICC Smart Seating API",
    description="Backend for Winter Hacks – Bewars Baddies",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- Helper functions ----------

def guest_to_optimizer(g: Guest) -> Dict[str, Any]:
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
        "table_id": str(g.table_id) if g.table_id is not None else None,
        "seat_number": g.seat_number,
    }


def get_next_optimization_run(db: Session) -> int:
    last = (
        db.query(SeatingAssignment)
        .order_by(SeatingAssignment.optimization_run.desc())
        .first()
    )
    return (last.optimization_run + 1) if last else 1


def get_latest_assignments(db: Session) -> List[Dict[str, Any]]:
    """Return ONLY the most recent optimization run's assignments."""
    latest = (
        db.query(SeatingAssignment)
        .order_by(SeatingAssignment.optimization_run.desc())
        .first()
    )
    if not latest:
        return []
    rows = (
        db.query(SeatingAssignment)
        .filter(SeatingAssignment.optimization_run == latest.optimization_run)
        .all()
    )
    return [
        {
            "guest_id": str(a.guest_id),
            "table_id": str(a.table_id),
            "seat_number": a.seat_number,
            "optimization_run": a.optimization_run,
        }
        for a in rows
    ]


def persist_assignments(db: Session, result: Dict[str, Any], run_id: int) -> None:
    """Save successful optimizer assignments into seating_assignments + update guests."""
    for asg in result.get("assignments", []):
        raw_guest_id = asg.get("guest_id") if asg.get("guest_id") is not None else asg.get("guestId")
        raw_table_id = asg.get("table_id") if asg.get("table_id") is not None else asg.get("tableId")
        raw_seat = asg.get("seat_number") if asg.get("seat_number") is not None else asg.get("seatNumber")

        guest_id = int(raw_guest_id)
        table_id = str(raw_table_id)
        seat = int(raw_seat)

        guest = db.query(Guest).filter(Guest.id == guest_id).first()
        if guest:
            guest.table_id = table_id
            guest.seat_number = seat

        db.add(
            SeatingAssignment(
                guest_id=guest_id,
                table_id=table_id,
                seat_number=seat,
                optimization_run=run_id,
            )
        )
    db.commit()


def build_optimize_response(
    result: Dict[str, Any],
    run_id: Optional[int],
    message: str,
) -> OptimizeResponse:
    assignments = [
        AssignmentOut(
            guest_id=str(a.get("guest_id") if a.get("guest_id") is not None else a.get("guestId")),
            table_id=str(a.get("table_id") if a.get("table_id") is not None else a.get("tableId")),
            seat_number=int(a.get("seat_number") if a.get("seat_number") is not None else a.get("seatNumber")),
            optimization_run=int(a.get("optimization_run") or run_id or 1),
        )
        for a in result.get("assignments", [])
    ]
    raw_score = result.get("objective_score")
    score = float(raw_score) if raw_score is not None else None
    excluded = [str(gid) for gid in result.get("excluded_guest_ids", [])]
    diagnostics = [str(d) for d in result.get("diagnostics", [])]
    wall_time = result.get("wall_time_seconds")

    return OptimizeResponse(
        status=str(result.get("status", "UNKNOWN")),
        assignments=assignments,
        objective_score=score,
        changes=result.get("changes", []),
        diagnostics=diagnostics,
        excluded_guest_ids=excluded,
        optimization_run=run_id,
        wall_time_seconds=float(wall_time) if wall_time is not None else None,
        message=message,
    )


# ---------- Existing Guest Endpoints ----------

@app.post("/guests/generate", tags=["Guests"])
def generate_guest_data(count: int = 400, db: Session = Depends(get_db)):
    try:
        from guest_generator import generate_guests
    except ModuleNotFoundError as exc:
        raise HTTPException(
            status_code=503,
            detail="faker is required for /guests/generate (install with: pip install faker)",
        ) from exc
    total = generate_guests(db, count)
    return {"message": f"Generated {total} synthetic guests", "count": total}


@app.get("/guests", response_model=List[GuestOut], tags=["Guests"])
def get_all_guests(
    skip: int = 0,
    limit: int = 100,
    rsvp_status: Optional[str] = None,
    family_id: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Guest)
    if rsvp_status:
        query = query.filter(Guest.rsvp_status == rsvp_status)
    if family_id:
        query = query.filter(Guest.family_id == family_id)
    return query.offset(skip).limit(limit).all()


@app.get("/guests/{guest_id}", response_model=GuestOut, tags=["Guests"])
def get_guest(guest_id: int, db: Session = Depends(get_db)):
    guest = db.query(Guest).filter(Guest.id == guest_id).first()
    if not guest:
        raise HTTPException(status_code=404, detail="Guest not found")
    return guest


@app.patch("/guests/{guest_id}", response_model=GuestOut, tags=["Guests"])
def update_guest(guest_id: int, payload: GuestUpdate, db: Session = Depends(get_db)):
    guest = db.query(Guest).filter(Guest.id == guest_id).first()
    if not guest:
        raise HTTPException(status_code=404, detail="Guest not found")

    updates = payload.model_dump(exclude_unset=True)
    if "rsvp_status" in updates and updates["rsvp_status"] not in ["pending", "confirmed", "declined"]:
        raise HTTPException(status_code=400, detail="Invalid RSVP status")
    if "table_id" in updates and updates["table_id"] is not None:
        updates["table_id"] = str(updates["table_id"])

    for field, value in updates.items():
        setattr(guest, field, value)

    db.commit()
    db.refresh(guest)
    return guest


# ---------- RSVP & Check-in ----------

@app.post("/guests/{guest_id}/rsvp", tags=["RSVP"])
def update_rsvp(guest_id: int, status: str, db: Session = Depends(get_db)):
    if status not in ["pending", "confirmed", "declined"]:
        raise HTTPException(status_code=400, detail="Invalid RSVP status")

    guest = db.query(Guest).filter(Guest.id == guest_id).first()
    if not guest:
        raise HTTPException(status_code=404, detail="Guest not found")

    guest.rsvp_status = status
    db.commit()
    return {"message": f"RSVP updated to {status}", "guest_id": guest_id}


@app.post("/guests/{guest_id}/checkin", tags=["Check-in"])
def check_in_guest(guest_id: int, db: Session = Depends(get_db)):
    guest = db.query(Guest).filter(Guest.id == guest_id).first()
    if not guest:
        raise HTTPException(status_code=404, detail="Guest not found")

    guest.checked_in = True
    db.commit()
    return {"message": "Guest checked in", "guest_id": guest_id, "name": guest.name}


# ---------- Seating ----------

@app.get("/seating", tags=["Seating"])
def get_current_seating(db: Session = Depends(get_db)):
    guests = db.query(Guest).filter(Guest.table_id.isnot(None)).all()
    return [
        {
            "guest_id": g.id,
            "name": g.name,
            "table_id": g.table_id,
            "seat_number": g.seat_number,
            "family_id": g.family_id,
            "accessibility": g.accessibility,
        }
        for g in guests
    ]


@app.get("/seating/stats", tags=["Seating"])
def seating_stats(db: Session = Depends(get_db)):
    total = db.query(Guest).count()
    confirmed = db.query(Guest).filter(Guest.rsvp_status == "confirmed").count()
    pending = db.query(Guest).filter(Guest.rsvp_status == "pending").count()
    checked_in = db.query(Guest).filter(Guest.checked_in == True).count()
    seated = db.query(Guest).filter(Guest.table_id.isnot(None)).count()

    return {
        "total_guests": total,
        "confirmed": confirmed,
        "checked_in": checked_in,
        "seated": seated,
        "pending_rsvp": pending,
    }


# ---------- Optimizer Endpoints (Person 2 integrated via optimizer_bridge) ----------

@app.post("/optimize", response_model=OptimizeResponse, tags=["Optimizer"])
def run_optimization(payload: OptimizeRequest, db: Session = Depends(get_db)):
    confirmed = db.query(Guest).filter(Guest.rsvp_status == "confirmed").all()
    if not confirmed:
        raise HTTPException(status_code=400, detail="No confirmed guests to seat")

    guests_payload = [guest_to_optimizer(g) for g in confirmed]
    tables_payload = [t.model_dump() for t in payload.tables]
    existing_assignments = [] if payload.force_reoptimize else get_latest_assignments(db)
    next_run_id = get_next_optimization_run(db)

    result = call_optimize_seating(
        guests_payload,
        tables_payload,
        existing_assignments=existing_assignments,
        optimization_run=next_run_id,
    )

    if result.get("status") in ("OPTIMAL", "FEASIBLE") and result.get("assignments"):
        for a in result["assignments"]:
            a["optimization_run"] = next_run_id
        persist_assignments(db, result, next_run_id)
        return build_optimize_response(
            result,
            next_run_id,
            "Optimization completed and assignments persisted",
        )

    return build_optimize_response(
        result,
        None,
        f"Optimization finished with status {result.get('status', 'UNKNOWN')} – no assignments persisted",
    )


@app.post("/guests/late-rsvp", response_model=OptimizeResponse, tags=["RSVP"])
def late_rsvp(payload: LateRSVPRequest, db: Session = Depends(get_db)):
    existing_email = db.query(Guest).filter(Guest.email == payload.email).first()
    if existing_email:
        raise HTTPException(status_code=409, detail="A guest with this email already exists")

    # Gather existing confirmed guests & latest assignments BEFORE inserting new_guest
    # so optimizer.add_rsvp does not receive duplicate guest IDs.
    existing_confirmed = db.query(Guest).filter(Guest.rsvp_status == "confirmed").all()
    existing_guests_payload = [guest_to_optimizer(g) for g in existing_confirmed]
    previous_assignments = get_latest_assignments(db)

    new_guest = Guest(
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        family_id=payload.family_id,
        age_group=payload.age_group,
        accessibility=payload.accessibility,
        comfort_pref=payload.comfort_pref,
        dietary=payload.dietary,
        notes=payload.notes,
        rsvp_status="confirmed",
        checked_in=False,
    )
    db.add(new_guest)
    db.commit()
    db.refresh(new_guest)

    tables_payload = [t.model_dump() for t in payload.tables]
    new_guest_dict = guest_to_optimizer(new_guest)
    next_run_id = get_next_optimization_run(db)

    result = call_add_rsvp(
        new_guest_dict,
        existing_guests_payload,
        tables_payload,
        previous_assignments,
        optimization_run=next_run_id,
    )

    if result.get("status") in ("OPTIMAL", "FEASIBLE") and result.get("assignments"):
        for a in result["assignments"]:
            a["optimization_run"] = next_run_id
        persist_assignments(db, result, next_run_id)
        return build_optimize_response(
            result,
            next_run_id,
            f"Late RSVP for {new_guest.name} processed and seating updated",
        )

    return build_optimize_response(
        result,
        None,
        f"Late RSVP for {new_guest.name} saved, but seating finished with status {result.get('status', 'UNKNOWN')}",
    )


@app.get("/")
def root():
    return {
        "message": "HICC Smart Seating API is running",
        "docs": "/docs",
        "person": "Person 3 - Backend",
        "version": "1.1.0",
    }
