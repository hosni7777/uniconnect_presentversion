from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator
from datetime import datetime
from typing import Literal, Optional, List
import re
#enumertae fields
FieldType = Literal[
    "software", "frontend", "backend", "fullstack",
    "cybersecurity", "networking", "data_science", "ai",
    "mobile", "devops", "finance", "marketing",
    "design", "management", "other"
]

def _validate_password_strength(v: str) -> str:
    if not re.search(r"[A-Z]", v):
        raise ValueError("Password must contain at least one uppercase letter")
    if not re.search(r"[a-z]", v):
        raise ValueError("Password must contain at least one lowercase letter")
    if not re.search(r"[0-9]", v):
        raise ValueError("Password must contain at least one number")
    if not re.search(r"[^A-Za-z0-9]", v):
        raise ValueError("Password must contain at least one special character")
    return v

# user
class UserBase(BaseModel):
    email: EmailStr
    username: str = Field(max_length=50)
    role: Literal["student", "company", "admin"]

class UserCreate(UserBase):
    password: str = Field(min_length=8)
    role: Literal["student", "company"]

    @field_validator("password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        return _validate_password_strength(v)

class UserRead(UserBase):
    id: int
    is_verified: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8)

    @field_validator("new_password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        return _validate_password_strength(v)

class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=8)

    @field_validator("new_password")
    @classmethod
    def password_strength(cls, v: str) -> str:
        return _validate_password_strength(v)

class ForgotPasswordRequest(BaseModel):
    email: EmailStr


# cv
class CVRead(BaseModel):
    file_path: str
    uploaded_at: datetime

    model_config = ConfigDict(from_attributes=True)


# skills
class SkillRead(BaseModel):
    id: int
    name: str

    model_config = ConfigDict(from_attributes=True)


# student fulll section
class StudentBase(BaseModel):
    full_name: str
    field_of_study: Optional[str] = None
    graduation_year: Optional[int] = None
    contact_email: Optional[EmailStr] = None
    contact_phone: Optional[str] = None
    description: Optional[str] = "No description"
    bio: Optional[str] = "No bio"
    profile_picture: Optional[str] = None

class StudentCreate(StudentBase):
    pass
# experiance section
class ExperienceRead(BaseModel):
    id: int
    company_name: str
    position: str
    start_date: str
    end_date: Optional[str] = None
    description: Optional[str] = None
    is_current: Optional[bool] = False

    model_config = ConfigDict(from_attributes=True)
class StudentRead(StudentBase):
    id: int
    cv: Optional[CVRead] = None
    skills: List[SkillRead] = Field(default_factory=list)
    experiences: List[ExperienceRead] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)

class StudentUpdate(BaseModel):
    full_name: Optional[str] = None
    field_of_study: Optional[str] = None
    graduation_year: Optional[int] = None
    contact_email: Optional[EmailStr] = None
    contact_phone: Optional[str] = None
    description: Optional[str] = None
    bio: Optional[str] = None


#company base
class CompanyBase(BaseModel):
    company_name: str
    field_of_work: Optional[str] = "Not specified"
    location: Optional[str] = "Location not specified"
    contact_email: Optional[EmailStr] = None
    contact_phone: Optional[str] = None
    description: Optional[str] = "No description"
    bio: Optional[str] = "No bio"
    profile_picture: Optional[str] = None

class CompanyCreate(CompanyBase):
    pass

class CompanySlimRead(CompanyBase):
    id: int

    model_config = ConfigDict(from_attributes=True)

class CompanyUpdate(BaseModel):
    company_name: Optional[str] = None
    field_of_work: Optional[str] = None
    location: Optional[str] = None
    description: Optional[str] = None
    bio: Optional[str] = None
    contact_email: Optional[EmailStr] = None
    contact_phone: Optional[str] = None


#opportunity update
class OpportunityBase(BaseModel):
    title: str
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    currency: Optional[str] = "USD"
    period: Optional[str] = "month"
    description: Optional[str] = "No description"
    type: Literal["job", "internship"] = "job"
    field: Optional[FieldType] = None
    is_open: Optional[bool] = True
    application_url: Optional[str] = None

class OpportunityCreate(OpportunityBase):
    pass

class OpportunityRead(OpportunityBase):
    id: int
    created_at: datetime
    company: Optional[CompanySlimRead] = None
    application_url: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)
#opportunity slim read for listing without company details
class OpportunitySlimRead(OpportunityBase):
    id: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

# Full CompanyRead defined after OpportunityRead so it can reference it
class CompanyRead(CompanyBase):
    id: int
    is_approved: Optional[bool] = False

    model_config = ConfigDict(from_attributes=True)

#opportunity update
class OpportunityUpdate(BaseModel):
    title: Optional[str] = None
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    currency: Optional[str] = None
    period: Optional[str] = None
    description: Optional[str] = None
    type: Optional[Literal["job", "internship"]] = None
    field: Optional[FieldType] = None
    is_open: Optional[bool] = None
    application_url: Optional[str] = None
    
# ----------------- APPLICATION 
class ApplicationBase(BaseModel):
    status: Optional[str] = "pending"
    cover_letter: Optional[str] = None

class ApplicationCreate(ApplicationBase):
    opportunity_id: int
    cover_letter: Optional[str] = None

class ApplicationRead(BaseModel):
    id: int
    opportunity_id: int
    status: Optional[str] = "pending"
    cover_letter: Optional[str] = None
    applied_at: datetime
    opportunity: Optional[OpportunityRead] = None

    model_config = ConfigDict(from_attributes=True)
# ----------------- AUTH (tokens)
class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"

    model_config = ConfigDict(from_attributes=True)

class TokenData(BaseModel):
    user_id: Optional[int] = None
    role: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class AdminCreate(BaseModel):
    email: EmailStr
    username: str = Field(max_length=50)
    password: str = Field(min_length=8)


# platforms opportunity
class PlatformOpportunityBase(BaseModel):
    title: str
    company_name: str
    company_email: Optional[EmailStr] = None
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    currency: Optional[str] = "USD"
    period: Optional[str] = "month"
    description: Optional[str] = "No description"
    type: Literal["job", "internship"] = "job"
    field: Optional[FieldType] = None
    is_open: Optional[bool] = True
    application_url: Optional[str] = None

class PlatformOpportunityCreate(PlatformOpportunityBase):
    pass

class PlatformOpportunityRead(PlatformOpportunityBase):
    id: int
    created_at: datetime
     
    model_config = ConfigDict(from_attributes=True)


#unified opportunity fileds
class UnifiedOpportunityRead(BaseModel):
    id: int
    title: str
    company_name: str
    company_id: Optional[int] = None
    company_logo: Optional[str] = None
    salary_min: Optional[int] = None
    salary_max: Optional[int] = None
    currency: Optional[str] = "USD"
    period: Optional[str] = "month"
    description: Optional[str] = "No description"
    type: str
    field: Optional[str] = None
    is_open: bool
    created_at: datetime
    source: str
    application_url: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

# Rebuild models that reference other models defined later in the file
CompanyRead.model_rebuild()




class ApplicationDetailRead(BaseModel):
    id: int
    student_id: int
    status: Optional[str] = "pending"
    cover_letter: Optional[str] = None
    applied_at: datetime

    model_config = ConfigDict(from_attributes=True)

# ── Learning Hub ──────────────────────────────────────────────────────────────

class TopicNodeCreate(BaseModel):
    label:       str
    level_name:  str
    parent_id:   int | None = None
    is_leaf:     bool = False
    node_type:   str = "choice"    # 'choice' | 'auto'
    description: str | None = None
    difficulty:  str | None = "Beginner"
    icon:        str | None = None

class TopicNodeUpdate(BaseModel):
    label:       str | None = None
    level_name:  str | None = None
    is_leaf:     bool | None = None
    node_type:   str | None = None
    description: str | None = None
    difficulty:  str | None = None
    icon:        str | None = None

class LearningSkillCreate(BaseModel):
    title:           str
    difficulty:      str
    estimated_hours: int

class LearningSkillRead(BaseModel):
    id:              int
    title:           str
    difficulty:      str
    estimated_hours: int
    
    model_config = ConfigDict(from_attributes=True)

class RoadmapStepCreate(BaseModel):
    node_id:        int
    skill_id:       int | None = None
    order:          int
    title:          str
    description:    str
    why_it_matters: str | None = None

class RoadmapStepUpdate(BaseModel):
    skill_id:       int | None = None
    order:          int | None = None
    title:          str | None = None
    description:    str | None = None
    why_it_matters: str | None = None

class StepResourceCreate(BaseModel):
    step_id:  int
    title:    str
    url:      str
    type:     str
    platform: str | None = None

class ProgressCreate(BaseModel):
    step_id: int
    node_id: int

# ── Node Resources (new system) ───────────────────────────────────────────────

class NodeResourceCreate(BaseModel):
    node_id:       int
    title:         str
    url:           str
    type:          str        # video, article, course, documentation
    platform:      str | None = None
    difficulty:    str = "Beginner"   # Beginner, Intermediate, Advanced
    display_order: int = 0

class NodeResourceRead(BaseModel):
    id:            int
    node_id:       int
    title:         str
    url:           str
    type:          str
    platform:      str | None = None
    difficulty:    str
    display_order: int

    model_config = ConfigDict(from_attributes=True)

class NodeProgressCreate(BaseModel):
    node_id: int
    is_completed: bool = True