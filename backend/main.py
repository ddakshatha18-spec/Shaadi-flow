from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List

from database import engine, get_db, Base
from models import Guest, SeatingAssignment
from schemas import GuestOut, GuestUpdate, OptimizeRequest, OptimizeResponse, SeatingAssignmentOut
from guest_generator import generate_guests

# Create tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="HICC Smart Seating API",
    description="Backend for Winter Hacks – Bewars Baddies",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------- Guest Endpoints ----------

@app.post("/guests/generate", tags=["Guests"])
def generate_guest_data(count: int = 400, db: Session = Depends(get_db)):
    total = generate_guests(db, count)
    return {"message": f"Generated {total} synthetic guests", "count": total}


@app.get("/guests", response_model=List[GuestOut], tags=["Guests"])
def get_all_guests(
    skip: int = 0,
    limit: int = 100,
    rsvp_status: str = None,
    family_id: str = None,
    db: Session = Depends(get_db)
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
    
    for field, value in payload.model_dump(exclude_unset=True).items():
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
            "accessibility": g.accessibility
        }
        for g in guests
    ]


@app.get("/seating/stats", tags=["Seating"])
def seating_stats(db: Session = Depends(get_db)):
    total = db.query(Guest).count()
    confirmed = db.query(Guest).filter(Guest.rsvp_status == "confirmed").count()
    checked_in = db.query(Guest).filter(Guest.checked_in == True).count()
    seated = db.query(Guest).filter(Guest.table_id.isnot(None)).count()
    
    return {
        "total_guests": total,
        "confirmed": confirmed,
        "checked_in": checked_in,
        "seated": seated,
        "pending_rsvp": total - confirmed
    }


# ---------- Optimizer Integration Point (for Person 2) ----------

@app.post("/optimize", response_model=OptimizeResponse, tags=["Optimizer"])
def run_optimization(payload: OptimizeRequest, db: Session = Depends(get_db)):
    """
    Placeholder endpoint.
    Person 2 will replace the logic with real OR-Tools call.
    """
    # TODO: Call Person 2's solver here
    return {
        "status": "success",
        "message": "Optimization endpoint ready – waiting for Person 2 solver integration",
        "assignments": []
    }


@app.get("/")
def root():
    return {
        "message": "HICC Smart Seating API is running",
        "docs": "/docs",
        "person": "Person 3 - Backend"
    }