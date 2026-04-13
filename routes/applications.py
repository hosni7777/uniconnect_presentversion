from typing import Annotated, Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel

import schemas
import models
import exceptions
from database import get_db
from auth import get_current_user

router = APIRouter(
    prefix="/applications",
    tags=["Applications"]
)

db_dependency = Annotated[Session, Depends(get_db)]
current_user_dependency = Annotated[models.User, Depends(get_current_user)]


class ApplyRequest(BaseModel):
    opportunity_id: int
    cover_letter: Optional[str] = None


#  APPLY TO OPPORTUNITY
@router.post("/")
def apply_to_opportunity(
    application_data: ApplyRequest,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Student applies to an opportunity.
    - If opportunity has external URL → save application and return the URL
    - If no external URL → save application with cover letter
    """
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can apply to opportunities")

    student = db.query(models.Student).filter(models.Student.id == current_user.id).first()
    if not student:
        exceptions.raise_not_found_exception("Student profile not found, create one first")

    opportunity = db.query(models.Opportunity).filter(
        models.Opportunity.id == application_data.opportunity_id
    ).first()
    if not opportunity:
        exceptions.raise_not_found_exception("Opportunity not found")

    if not opportunity.is_open:
        exceptions.raise_bad_request_exception("This opportunity is closed")

    existing = db.query(models.Application).filter(
        models.Application.student_id == current_user.id,
        models.Application.opportunity_id == application_data.opportunity_id
    ).first()
    if existing:
        exceptions.raise_conflict_exception("You have already applied to this opportunity")

    application = models.Application(
        student_id=current_user.id,
        opportunity_id=application_data.opportunity_id,
        cover_letter=application_data.cover_letter,
        status="pending"
    )
    db.add(application)
    db.commit()
    db.refresh(application)

    if opportunity.application_url:
        return {
            "message": "Application saved. Please complete your application on the company website.",
            "application_url": opportunity.application_url,
            "application_id": application.id
        }

    return {
        "message": "Application submitted successfully",
        "application_id": application.id,
        "status": application.status,
        "applied_at": application.applied_at
    }


# GET MY APPLICATIONS (STUDENT) 
@router.get("/my", response_model=list[schemas.ApplicationRead])
def get_my_applications(
    db: db_dependency,
    current_user: current_user_dependency,
    page: int = 1,
    limit: int = 10
):
    """
    Get all applications submitted by the authenticated student.
    Shows only application data without student's own profile.
    """
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can view their applications")

    skip = (page - 1) * limit
    applications = db.query(models.Application).filter(
        models.Application.student_id == current_user.id
    ).offset(skip).limit(limit).all()

    return applications