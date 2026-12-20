from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.sql import func

from database import Base


class Guest(Base):
    __tablename__ = "guests"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True)
    phone = Column(String, nullable=True)
    family_id = Column(String, index=True)
    age_group = Column(String, default="adult")
    accessibility = Column(String, default="none")
    comfort_pref = Column(String, default="any")
    dietary = Column(String, default="none")
    rsvp_status = Column(String, default="pending")
    checked_in = Column(Boolean, default=False)
    table_id = Column(String, nullable=True)
    seat_number = Column(Integer, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class SeatingAssignment(Base):
    __tablename__ = "seating_assignments"

    id = Column(Integer, primary_key=True, index=True)
    guest_id = Column(Integer, ForeignKey("guests.id"), index=True)
    table_id = Column(String, nullable=False)
    seat_number = Column(Integer, nullable=False)
    optimization_run = Column(Integer, default=1, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class GuestConstraint(Base):
    __tablename__ = "guest_constraints"

    id = Column(Integer, primary_key=True, index=True)
    guest_id = Column(Integer, ForeignKey("guests.id"), nullable=False, index=True)
    target_guest_id = Column(Integer, ForeignKey("guests.id"), nullable=False, index=True)
    type = Column(String, nullable=False, default="must_separate")
