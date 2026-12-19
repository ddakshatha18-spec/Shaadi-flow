from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, List, Any, Union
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
    table_id: Optional[Union[str, int]] = None
    seat_number: Optional[int] = None
    notes: Optional[str] = None


class GuestOut(GuestBase):
    id: int
    checked_in: bool
    table_id: Optional[Union[str, int]] = None
    seat_number: Optional[int] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TableIn(BaseModel):
    id: str
    capacity: int = Field(..., ge=0)
    wheelchair_accessible: bool = False
    hearing_accessible: bool = False
    vision_accessible: bool = False
    comfortable: bool = False
    zones: List[str] = Field(default_factory=list)
    draughty: bool = False


class OptimizeRequest(BaseModel):
    tables: List[TableIn] = Field(..., description="Venue tables from Person 1")
    force_reoptimize: bool = False


class AssignmentOut(BaseModel):
    guest_id: str
    table_id: str
    seat_number: int
    optimization_run: int


# Backward-compatible alias for earlier imports
SeatingAssignmentOut = AssignmentOut


class OptimizeResponse(BaseModel):
    status: str
    assignments: List[AssignmentOut] = Field(default_factory=list)
    objective_score: Optional[float] = None
    changes: List[Any] = Field(default_factory=list)
    diagnostics: List[str] = Field(default_factory=list)
    excluded_guest_ids: List[str] = Field(default_factory=list)
    optimization_run: Optional[int] = None
    wall_time_seconds: Optional[float] = None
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
    notes: Optional[str] = None
    tables: List[TableIn]
