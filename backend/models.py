from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.sql import func
from database import Base


class Guest(Base):
    __tablename__ = "guests"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True)
    phone = Column(String, nullable=True)

    family_id = Column(String, index=True)          # same family_id = same family
    age_group = Column(String, default="adult")     # child / adult / senior
    accessibility = Column(String, default="none")  # none / wheelchair / hearing / vision
    comfort_pref = Column(String, default="any")    # front / middle / back / aisle / any
    dietary = Column(String, default="none")

    rsvp_status = Column(String, default="pending") # pending / confirmed / declined
    checked_in = Column(Boolean, default=False)

    table_id = Column(String, nullable=True)        # string to match optimizer & Venue3D (e.g. "T01" or "1")
    seat_number = Column(Integer, nullable=True)

    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class SeatingAssignment(Base):
    __tablename__ = "seating_assignments"

    id = Column(Integer, primary_key=True, index=True)
    guest_id = Column(Integer, ForeignKey("guests.id"), index=True)
    table_id = Column(String)                       # string to match optimizer & Venue3D
    seat_number = Column(Integer)
    optimization_run = Column(Integer, default=1, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
