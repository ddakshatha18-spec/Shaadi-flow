from pydantic import BaseModel, Field
from typing import Optional, List, Any, Dict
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
    table_id: Optional[int] = None
    seat_number: Optional[int] = None
    created_at: datetime

    class Config:
        from_attributes = True


class TableIn(BaseModel):
    id: str
    capacity: int
    wheelchair_accessible: bool = False
    hearing_accessible: bool = False
    vision_accessible: bool = False
    comfortable: bool = False
    zones: List[str] = []
    draughty: bool = False


class OptimizeRequest(BaseModel):
    tables: List[TableIn] = Field(..., description="Venue tables from Person 1")
    force_reoptimize: bool = False


class AssignmentOut(BaseModel):
    guest_id: str
    table_id: str
    seat_number: int
    optimization_run: int


class OptimizeResponse(BaseModel):
    status: str
    assignments: List[AssignmentOut]
    objective_score: float
    changes: List[Any] = []
    diagnostics: List[Any] = []
    excluded_guest_ids: List[str] = []
    message: Optional[str] = None


class LateRSVPRequest(BaseModel):
    name: str
    email: str
    phone: Optional[str] = None
    family_id: Optional[str] = None
    age_group: str = "adult"
    accessibility: str = "none"
    comfort_pref: str = "any"
    dietary: str = "none"
    tables: List[TableIn] 

class GuestConstraintCreate(BaseModel):
    guest_id: int
    target_guest_id: int
    type: str = "must_separate"

class GuestConstraintOut(BaseModel):
    id: int
    guest_id: int
    target_guest_id: int
    type: str

    class Config:
        from_attributes = True

class OptimizeRequest(BaseModel):
    tables: List[TableIn]
    force_reoptimize: bool = False
    time_limit_seconds: Optional[int] = 30          # ← new field             # needed so we can re-optimize