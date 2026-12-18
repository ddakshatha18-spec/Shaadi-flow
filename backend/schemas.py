from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime

class GuestBase(BaseModel):
    name: str
    email: str
    phone: Optional[str] = None
    family_id: Optional[str] = None
    age_group: Optional[str] = "adult"
    accessibility: Optional[str] = "none"
    comfort_pref: Optional[str] = "any"
    dietary: Optional[str] = "none"
    rsvp_status: Optional[str] = "pending"
    notes: Optional[str] = None

class GuestCreate(GuestBase):
    pass

class GuestUpdate(BaseModel):
    rsvp_status: Optional[str] = None
    checked_in: Optional[bool] = None
    table_id: Optional[int] = None
    seat_number: Optional[int] = None
    notes: Optional[str] = None

class GuestOut(GuestBase):
    id: int
    checked_in: bool
    table_id: Optional[int]
    seat_number: Optional[int]
    created_at: datetime

    class Config:
        from_attributes = True

class SeatingAssignmentOut(BaseModel):
    guest_id: int
    table_id: int
    seat_number: int
    optimization_run: int

class OptimizeRequest(BaseModel):
    # Placeholder – Person 2 will define real request later
    force_reoptimize: bool = False

class OptimizeResponse(BaseModel):
    status: str
    message: str
    assignments: List[SeatingAssignmentOut] = []