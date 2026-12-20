from datetime import datetime
from typing import Any, List, Literal, Optional, Union

from pydantic import BaseModel, ConfigDict, Field


RsvpStatus = Literal["pending", "confirmed", "declined"]


class GuestBase(BaseModel):
    name: str
    email: str
    phone: Optional[str] = None
    family_id: Optional[str] = None
    age_group: Optional[str] = "adult"
    accessibility: Optional[str] = "none"
    comfort_pref: Optional[str] = "any"
    dietary: Optional[str] = "none"
    rsvp_status: RsvpStatus = "pending"
    notes: Optional[str] = None


class GuestCreate(GuestBase):
    pass


class GuestUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    family_id: Optional[str] = None
    age_group: Optional[str] = None
    accessibility: Optional[str] = None
    comfort_pref: Optional[str] = None
    dietary: Optional[str] = None
    rsvp_status: Optional[RsvpStatus] = None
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
    tables: List[TableIn]
    force_reoptimize: bool = False
    time_limit_seconds: Optional[int] = Field(default=30, gt=0)


class AssignmentOut(BaseModel):
    guest_id: str
    table_id: str
    seat_number: int
    optimization_run: int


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
    time_limit_seconds: Optional[int] = Field(default=30, gt=0)


class GuestConstraintCreate(BaseModel):
    guest_id: int
    target_guest_id: int
    type: str = "must_separate"


class GuestConstraintOut(BaseModel):
    id: int
    guest_id: int
    target_guest_id: int
    type: str

    model_config = ConfigDict(from_attributes=True)


class PublishedAssignmentItem(BaseModel):
    guest_id: int
    name: Optional[str] = None
    table_id: str
    seat_number: int = 1
    family_id: Optional[str] = None
    accessibility: Optional[str] = "none"


class PublishSeatingRequest(BaseModel):
    wedding_code: str = Field(default="AM-27DEC-400", min_length=1)
    planner_name: Optional[str] = None
    optimization_run: Optional[int] = None
    assignments: Optional[List[PublishedAssignmentItem]] = None


class PublishedSeatingOut(BaseModel):
    wedding_code: str
    published: bool
    published_at: Optional[datetime] = None
    planner_name: Optional[str] = None
    optimization_run: Optional[int] = None
    assignments: List[PublishedAssignmentItem] = Field(default_factory=list)
