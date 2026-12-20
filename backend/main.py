import json
from typing import Any, Dict, List, Optional

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from auth import verify_cognito_token
from database import Base, engine, get_db
from models import Guest, GuestConstraint, PublishedPlan, SeatingAssignment
from optimizer_bridge import call_add_rsvp, call_optimize_seating
from schemas import (
    AssignmentOut,
    GuestConstraintCreate,
    GuestConstraintOut,
    GuestCreate,
    GuestOut,
    GuestUpdate,
    LateRSVPRequest,
    OptimizeRequest,
    OptimizeResponse,
    PublishedAssignmentItem,
    PublishedSeatingOut,
    PublishSeatingRequest,
)


Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="HICC Smart Seating API",
    description="Backend for Winter Hacks - Bewars Baddies",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


RSVP_STATUSES = {"pending", "confirmed", "declined"}


def guest_to_optimizer(guest: Guest) -> Dict[str, Any]:
    return {
        "id": str(guest.id),
        "name": guest.name,
        "email": guest.email,
        "phone": guest.phone,
        "family_id": guest.family_id or "",
        "age_group": guest.age_group or "adult",
        "accessibility": guest.accessibility or "none",
        "comfort_pref": guest.comfort_pref or "any",
        "dietary": guest.dietary or "none",
        "rsvp_status": guest.rsvp_status,
        "checked_in": guest.checked_in,
        "table_id": str(guest.table_id) if guest.table_id is not None else None,
        "seat_number": guest.seat_number,
    }


def add_separation_constraints(
    db: Session, guests: List[Dict[str, Any]]
) -> List[Dict[str, Any]]:
    guests_by_id = {str(guest["id"]): guest for guest in guests}
    for guest in guests:
        guest["must_separate"] = []

    for constraint in db.query(GuestConstraint).all():
        guest_id = str(constraint.guest_id)
        target_id = str(constraint.target_guest_id)
        if guest_id in guests_by_id and target_id in guests_by_id:
            guests_by_id[guest_id]["must_separate"].append(target_id)
            guests_by_id[target_id]["must_separate"].append(guest_id)
    return guests


def get_next_optimization_run(db: Session) -> int:
    latest = (
        db.query(SeatingAssignment.optimization_run)
        .order_by(SeatingAssignment.optimization_run.desc())
        .first()
    )
    return (latest[0] + 1) if latest and latest[0] is not None else 1


def get_latest_assignments(db: Session) -> List[Dict[str, Any]]:
    latest = (
        db.query(SeatingAssignment.optimization_run)
        .order_by(SeatingAssignment.optimization_run.desc())
        .first()
    )
    if not latest or latest[0] is None:
        return []

    assignments = (
        db.query(SeatingAssignment)
        .filter(SeatingAssignment.optimization_run == latest[0])
        .order_by(SeatingAssignment.id)
        .all()
    )
    return [
        {
            "guest_id": str(assignment.guest_id),
            "guestId": str(assignment.guest_id),
            "table_id": str(assignment.table_id),
            "tableId": str(assignment.table_id),
            "seat_number": assignment.seat_number,
            "seatNumber": assignment.seat_number,
            "optimization_run": assignment.optimization_run,
        }
        for assignment in assignments
    ]


def persist_assignments(db: Session, result: Dict[str, Any], run_id: int) -> None:
    """Persist one optimizer run atomically, rolling back partial writes on failure."""
    try:
        for assignment in result.get("assignments", []):
            raw_guest_id = assignment.get("guest_id")
            if raw_guest_id is None:
                raw_guest_id = assignment.get("guestId")
            raw_table_id = assignment.get("table_id")
            if raw_table_id is None:
                raw_table_id = assignment.get("tableId")
            raw_seat_number = assignment.get("seat_number")
            if raw_seat_number is None:
                raw_seat_number = assignment.get("seatNumber")

            guest_id = int(raw_guest_id)
            table_id = str(raw_table_id)
            seat_number = int(raw_seat_number)
            guest = db.query(Guest).filter(Guest.id == guest_id).first()
            if guest is None:
                raise ValueError(f"Optimizer returned unknown guest id {guest_id}")

            guest.table_id = table_id
            guest.seat_number = seat_number
            db.add(
                SeatingAssignment(
                    guest_id=guest_id,
                    table_id=table_id,
                    seat_number=seat_number,
                    optimization_run=run_id,
                )
            )
        db.commit()
    except Exception:
        db.rollback()
        raise


def build_optimize_response(
    result: Dict[str, Any], run_id: Optional[int], message: str
) -> OptimizeResponse:
    assignments = []
    for assignment in result.get("assignments", []):
        guest_id = assignment.get("guest_id")
        if guest_id is None:
            guest_id = assignment.get("guestId")
        table_id = assignment.get("table_id")
        if table_id is None:
            table_id = assignment.get("tableId")
        seat_number = assignment.get("seat_number")
        if seat_number is None:
            seat_number = assignment.get("seatNumber")
        assignments.append(
            AssignmentOut(
                guest_id=str(guest_id),
                table_id=str(table_id),
                seat_number=int(seat_number),
                optimization_run=int(assignment.get("optimization_run") or run_id or 1),
            )
        )

    score = result.get("objective_score")
    wall_time = result.get("wall_time_seconds")
    return OptimizeResponse(
        status=str(result.get("status", "UNKNOWN")),
        assignments=assignments,
        objective_score=float(score) if score is not None else None,
        changes=result.get("changes", []),
        diagnostics=[str(item) for item in result.get("diagnostics", [])],
        excluded_guest_ids=[str(item) for item in result.get("excluded_guest_ids", [])],
        optimization_run=run_id,
        wall_time_seconds=float(wall_time) if wall_time is not None else None,
        message=message,
    )


@app.get("/", tags=["Health"])
def root() -> Dict[str, str]:
    return {
        "message": "HICC Smart Seating API is running",
        "docs": "/docs",
        "person": "Person 3 - Backend",
        "version": "1.1.0",
    }


@app.post("/guests/generate", tags=["Guests"])
def generate_guest_data(
    count: int = Query(default=400, ge=0), db: Session = Depends(get_db)
) -> Dict[str, Any]:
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
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=1000),
    rsvp_status: Optional[str] = None,
    family_id: Optional[str] = None,
    db: Session = Depends(get_db),
) -> List[Guest]:
    query = db.query(Guest)
    if rsvp_status is not None:
        if rsvp_status not in RSVP_STATUSES:
            raise HTTPException(status_code=400, detail="Invalid RSVP status")
        query = query.filter(Guest.rsvp_status == rsvp_status)
    if family_id is not None:
        query = query.filter(Guest.family_id == family_id)
    return query.order_by(Guest.id).offset(skip).limit(limit).all()


@app.get("/guests/constraints", response_model=List[GuestConstraintOut], tags=["Constraints"])
def list_constraints(db: Session = Depends(get_db)) -> List[GuestConstraint]:
    return db.query(GuestConstraint).order_by(GuestConstraint.id).all()


@app.post(
    "/guests/constraints",
    response_model=GuestConstraintOut,
    tags=["Constraints"],
)
def create_constraint(
    payload: GuestConstraintCreate,
    db: Session = Depends(get_db),
    user: Dict[str, Any] = Depends(verify_cognito_token),
) -> GuestConstraint:
    if payload.guest_id == payload.target_guest_id:
        raise HTTPException(status_code=400, detail="Cannot separate a guest from themselves")
    if payload.type != "must_separate":
        raise HTTPException(status_code=400, detail="Unsupported guest constraint type")

    guest_ids = {payload.guest_id, payload.target_guest_id}
    found_ids = {
        row[0]
        for row in db.query(Guest.id).filter(Guest.id.in_(guest_ids)).all()
    }
    if found_ids != guest_ids:
        raise HTTPException(status_code=404, detail="One or both guests were not found")

    existing = (
        db.query(GuestConstraint)
        .filter(
            GuestConstraint.guest_id == payload.guest_id,
            GuestConstraint.target_guest_id == payload.target_guest_id,
            GuestConstraint.type == payload.type,
        )
        .first()
    )
    if existing is not None:
        return existing

    constraint = GuestConstraint(
        guest_id=payload.guest_id,
        target_guest_id=payload.target_guest_id,
        type=payload.type,
    )
    try:
        db.add(constraint)
        db.commit()
        db.refresh(constraint)
    except Exception:
        db.rollback()
        raise
    return constraint


@app.delete("/guests/constraints/{constraint_id}", tags=["Constraints"])
def delete_constraint(
    constraint_id: int,
    db: Session = Depends(get_db),
    user: Dict[str, Any] = Depends(verify_cognito_token),
) -> Dict[str, str]:
    constraint = db.query(GuestConstraint).filter(GuestConstraint.id == constraint_id).first()
    if constraint is None:
        raise HTTPException(status_code=404, detail="Constraint not found")
    try:
        db.delete(constraint)
        db.commit()
    except Exception:
        db.rollback()
        raise
    return {"message": "Constraint deleted"}


@app.get("/guests/{guest_id}", response_model=GuestOut, tags=["Guests"])
def get_guest(guest_id: int, db: Session = Depends(get_db)) -> Guest:
    guest = db.query(Guest).filter(Guest.id == guest_id).first()
    if guest is None:
        raise HTTPException(status_code=404, detail="Guest not found")
    return guest


@app.patch("/guests/{guest_id}", response_model=GuestOut, tags=["Guests"])
def update_guest(
    guest_id: int, payload: GuestUpdate, db: Session = Depends(get_db)
) -> Guest:
    guest = db.query(Guest).filter(Guest.id == guest_id).first()
    if guest is None:
        raise HTTPException(status_code=404, detail="Guest not found")

    updates = payload.model_dump(exclude_unset=True)
    if "email" in updates and updates["email"] is not None:
        updates["email"] = updates["email"].strip()
    if "table_id" in updates and updates["table_id"] is not None:
        updates["table_id"] = str(updates["table_id"])
    for field, value in updates.items():
        setattr(guest, field, value)

    try:
        db.commit()
        db.refresh(guest)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="A guest with this email already exists") from exc
    except Exception:
        db.rollback()
        raise
    return guest


@app.post("/guests/{guest_id}/rsvp", tags=["RSVP"])
def update_rsvp(
    guest_id: int, status: str, db: Session = Depends(get_db)
) -> Dict[str, Any]:
    if status not in RSVP_STATUSES:
        raise HTTPException(status_code=400, detail="Invalid RSVP status")
    guest = db.query(Guest).filter(Guest.id == guest_id).first()
    if guest is None:
        raise HTTPException(status_code=404, detail="Guest not found")
    guest.rsvp_status = status
    db.commit()
    return {"message": f"RSVP updated to {status}", "guest_id": guest_id}


@app.post("/guests/{guest_id}/checkin", tags=["Check-in"])
def check_in_guest(guest_id: int, db: Session = Depends(get_db)) -> Dict[str, Any]:
    guest = db.query(Guest).filter(Guest.id == guest_id).first()
    if guest is None:
        raise HTTPException(status_code=404, detail="Guest not found")
    guest.checked_in = True
    db.commit()
    return {"message": "Guest checked in", "guest_id": guest_id, "name": guest.name}


@app.post("/guests", response_model=GuestOut, tags=["Guests"])
def create_guest(
    payload: GuestCreate,
    db: Session = Depends(get_db),
    user: Dict[str, Any] = Depends(verify_cognito_token),
) -> Guest:
    guest_data = payload.model_dump()
    guest_data["email"] = guest_data["email"].strip()
    guest = Guest(**guest_data)
    try:
        db.add(guest)
        db.commit()
        db.refresh(guest)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="A guest with this email already exists") from exc
    except Exception:
        db.rollback()
        raise
    return guest


@app.get("/seating", tags=["Seating"])
def get_current_seating(db: Session = Depends(get_db)) -> List[Dict[str, Any]]:
    guests = (
        db.query(Guest)
        .filter(Guest.table_id.isnot(None))
        .order_by(Guest.table_id, Guest.seat_number, Guest.id)
        .all()
    )
    return [
        {
            "guest_id": guest.id,
            "name": guest.name,
            "table_id": guest.table_id,
            "seat_number": guest.seat_number,
            "family_id": guest.family_id,
            "accessibility": guest.accessibility,
        }
        for guest in guests
    ]


@app.get("/seating/stats", tags=["Seating"])
def seating_stats(db: Session = Depends(get_db)) -> Dict[str, int]:
    total = db.query(Guest).count()
    confirmed = db.query(Guest).filter(Guest.rsvp_status == "confirmed").count()
    pending = db.query(Guest).filter(Guest.rsvp_status == "pending").count()
    checked_in = db.query(Guest).filter(Guest.checked_in.is_(True)).count()
    seated = db.query(Guest).filter(Guest.table_id.isnot(None)).count()
    return {
        "total_guests": total,
        "confirmed": confirmed,
        "checked_in": checked_in,
        "seated": seated,
        "pending_rsvp": pending,
    }


@app.post("/seating/publish", response_model=PublishedSeatingOut, tags=["Seating"])
def publish_seating_plan(
    payload: PublishSeatingRequest,
    db: Session = Depends(get_db),
    user: Dict[str, Any] = Depends(verify_cognito_token),
) -> PublishedSeatingOut:
    """Publish a seating plan snapshot for a wedding so the Family Portal can view it."""
    code = payload.wedding_code.strip().upper()
    if payload.assignments is not None:
        items = [item.model_dump() for item in payload.assignments]
    else:
        guests = (
            db.query(Guest)
            .filter(Guest.table_id.isnot(None))
            .order_by(Guest.table_id, Guest.seat_number, Guest.id)
            .all()
        )
        items = [
            {
                "guest_id": g.id,
                "name": g.name,
                "table_id": str(g.table_id),
                "seat_number": g.seat_number or 1,
                "family_id": g.family_id,
                "accessibility": g.accessibility or "none",
            }
            for g in guests
        ]

    record = db.query(PublishedPlan).filter(PublishedPlan.wedding_code == code).first()
    if record is None:
        record = PublishedPlan(
            wedding_code=code,
            planner_name=payload.planner_name,
            optimization_run=payload.optimization_run,
            assignments_json=json.dumps(items),
        )
        db.add(record)
    else:
        record.planner_name = payload.planner_name or record.planner_name
        record.optimization_run = payload.optimization_run
        record.assignments_json = json.dumps(items)

    try:
        db.commit()
        db.refresh(record)
    except Exception:
        db.rollback()
        raise

    return PublishedSeatingOut(
        wedding_code=record.wedding_code,
        published=True,
        published_at=record.published_at,
        planner_name=record.planner_name,
        optimization_run=record.optimization_run,
        assignments=[PublishedAssignmentItem(**item) for item in items],
    )


@app.get("/seating/published", response_model=PublishedSeatingOut, tags=["Seating"])
def get_published_seating(
    wedding_code: str = Query(default="AM-27DEC-400", min_length=1),
    db: Session = Depends(get_db),
) -> PublishedSeatingOut:
    """
    Read-only Family Portal endpoint gated by wedding_code.
    Intentionally does NOT require a planner Cognito token so families never hit 403 Forbidden.
    """
    code = wedding_code.strip().upper()
    record = db.query(PublishedPlan).filter(PublishedPlan.wedding_code == code).first()
    if record is None:
        return PublishedSeatingOut(
            wedding_code=code,
            published=False,
            assignments=[],
        )

    try:
        raw_items = json.loads(record.assignments_json or "[]")
    except ValueError:
        raw_items = []

    return PublishedSeatingOut(
        wedding_code=record.wedding_code,
        published=True,
        published_at=record.published_at,
        planner_name=record.planner_name,
        optimization_run=record.optimization_run,
        assignments=[PublishedAssignmentItem(**item) for item in raw_items],
    )


@app.post(
    "/optimize",
    response_model=OptimizeResponse,
    tags=["Optimizer"],
)
def run_optimization(
    payload: OptimizeRequest,
    db: Session = Depends(get_db),
    user: Dict[str, Any] = Depends(verify_cognito_token),
) -> OptimizeResponse:
    confirmed = db.query(Guest).filter(Guest.rsvp_status == "confirmed").all()
    if not confirmed:
        raise HTTPException(status_code=400, detail="No confirmed guests to seat")

    guests_payload = add_separation_constraints(
        db, [guest_to_optimizer(guest) for guest in confirmed]
    )
    tables_payload = [table.model_dump() for table in payload.tables]
    existing_assignments = [] if payload.force_reoptimize else get_latest_assignments(db)
    run_id = get_next_optimization_run(db)
    result = call_optimize_seating(
        guests_payload,
        tables_payload,
        existing_assignments=existing_assignments,
        time_limit_seconds=payload.time_limit_seconds or 30,
        optimization_run=run_id,
    )

    if result.get("status") in {"OPTIMAL", "FEASIBLE"} and result.get("assignments"):
        for assignment in result["assignments"]:
            assignment["optimization_run"] = run_id
        persist_assignments(db, result, run_id)
        message = "Optimization completed and assignments persisted"
        return build_optimize_response(result, run_id, message)

    status = result.get("status", "UNKNOWN")
    return build_optimize_response(
        result, None, f"Optimization finished with status {status}; no assignments persisted"
    )


@app.post(
    "/guests/late-rsvp",
    response_model=OptimizeResponse,
    tags=["RSVP"],
)
def late_rsvp(
    payload: LateRSVPRequest,
    db: Session = Depends(get_db),
    user: Dict[str, Any] = Depends(verify_cognito_token),
) -> OptimizeResponse:
    normalized_email = payload.email.strip()
    guest = (
        db.query(Guest)
        .filter(func.lower(Guest.email) == normalized_email.lower())
        .first()
    )
    is_new_guest = guest is None

    if is_new_guest:
        guest = Guest(
            name=payload.name,
            email=normalized_email,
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
        try:
            db.add(guest)
            db.commit()
            db.refresh(guest)
        except IntegrityError as exc:
            db.rollback()
            raise HTTPException(
                status_code=409,
                detail="A guest with this email was added concurrently; retry the request",
            ) from exc
        except Exception:
            db.rollback()
            raise
    else:
        guest.rsvp_status = "confirmed"
        try:
            db.commit()
            db.refresh(guest)
        except Exception:
            db.rollback()
            raise

    confirmed = db.query(Guest).filter(Guest.rsvp_status == "confirmed").all()
    confirmed_payload = add_separation_constraints(
        db, [guest_to_optimizer(item) for item in confirmed]
    )
    new_guest_payload = next(
        item for item in confirmed_payload if item["id"] == str(guest.id)
    )
    existing_guests_payload = [
        item for item in confirmed_payload if item["id"] != str(guest.id)
    ]
    tables_payload = [table.model_dump() for table in payload.tables]
    previous_assignments = get_latest_assignments(db)
    run_id = get_next_optimization_run(db)
    result = call_add_rsvp(
        new_guest_payload,
        existing_guests_payload,
        tables_payload,
        previous_assignments,
        time_limit_seconds=payload.time_limit_seconds or 30,
        optimization_run=run_id,
    )

    if result.get("status") in {"OPTIMAL", "FEASIBLE"} and result.get("assignments"):
        for assignment in result["assignments"]:
            assignment["optimization_run"] = run_id
        persist_assignments(db, result, run_id)
        return build_optimize_response(
            result,
            run_id,
            f"Late RSVP for {guest.name} processed and seating updated",
        )

    status = result.get("status", "UNKNOWN")
    prefix = "Late RSVP updated" if not is_new_guest else "Late RSVP saved"
    return build_optimize_response(
        result,
        None,
        f"{prefix} for {guest.name}, but seating finished with status {status}",
    )
