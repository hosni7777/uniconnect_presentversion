from typing import Annotated, Optional
from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session, joinedload
from pydantic import BaseModel

import schemas
import models
import exceptions
from database import get_db
from auth import get_current_user
from limiter import limiter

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
@limiter.limit("15/minute")
def apply_to_opportunity(
    request: Request,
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
@router.get("/my")
def get_my_applications(
    db: db_dependency,
    current_user: current_user_dependency,
    page: int = 1,
    limit: int = 10
):
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can view their applications")

    skip = (page - 1) * limit
    applications = (
        db.query(models.Application)
        .options(
            joinedload(models.Application.opportunity).joinedload(models.Opportunity.company)
        )
        .filter(models.Application.student_id == current_user.id)
        .order_by(models.Application.applied_at.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )

    result = []
    for app in applications:
        item = {
            "id": app.id,
            "opportunity_id": app.opportunity_id,
            "status": app.status or "pending",
            "cover_letter": app.cover_letter,
            "applied_at": app.applied_at.isoformat() if app.applied_at else None,
            "opportunity": None,
        }
        if app.opportunity:
            opp = app.opportunity
            company_info = None
            if opp.company:
                company_info = {
                    "id": opp.company.id,
                    "company_name": opp.company.company_name,
                    "profile_picture": opp.company.profile_picture,
                }
            else:
                # Opportunity exists but company was deleted or not linked — treat as platform
                company_info = {"id": None, "company_name": "Platform / Admin", "profile_picture": None}

            item["opportunity"] = {
                "id": opp.id,
                "title": opp.title,
                "description": opp.description,
                "type": opp.type,
                "field": opp.field,
                "salary_min": opp.salary_min,
                "salary_max": opp.salary_max,
                "application_url": opp.application_url,
                "created_at": opp.created_at.isoformat() if opp.created_at else None,
                "company": company_info,
            }
        else:
            # Not in opportunities table — check platform_opportunities (admin-posted)
            platform_opp = db.query(models.PlatformOpportunity).filter(
                models.PlatformOpportunity.id == app.opportunity_id
            ).first()
            if platform_opp:
                item["opportunity"] = {
                    "id": platform_opp.id,
                    "title": platform_opp.title,
                    "description": platform_opp.description,
                    "type": platform_opp.type,
                    "field": platform_opp.field,
                    "salary_min": platform_opp.salary_min,
                    "salary_max": platform_opp.salary_max,
                    "application_url": platform_opp.application_url,
                    "created_at": platform_opp.created_at.isoformat() if platform_opp.created_at else None,
                    "company": {
                        "id": None,
                        "company_name": platform_opp.company_name or "Platform",
                        "profile_picture": None,
                    },
                }
        result.append(item)
    return result