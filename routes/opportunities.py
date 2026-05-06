from typing import Annotated, Optional
from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session
from sqlalchemy import select, union_all, literal

import schemas
import models
import exceptions
from database import get_db
from auth import get_current_user
from limiter import limiter

router = APIRouter(
    prefix="/opportunities",
    tags=["Opportunities"]
)

db_dependency = Annotated[Session, Depends(get_db)]
current_user_dependency = Annotated[models.User, Depends(get_current_user)]


# COMBINED FEED
@router.get("/feed", response_model=list[schemas.UnifiedOpportunityRead])
@limiter.limit("30/minute")
def get_feed(
    request: Request,
    db: db_dependency,
    current_user: current_user_dependency,
    keyword: Optional[str] = Query(None, description="Search by title"),
    type: Optional[str] = Query(None, description="Filter by type: job or internship"),
    field: Optional[str] = Query(None, description="Filter by field"),
    company_name: Optional[str] = Query(None, description="Filter by company name"),
    min_salary: Optional[int] = Query(None, description="Minimum salary"),
    max_salary: Optional[int] = Query(None, description="Maximum salary"),
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=50)
):
    """
    Browse all open opportunities combined (company + platform).
    All filtering, sorting and pagination done at DB level.
    Keyword search on title only.
    """
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can browse opportunities")

    skip = (page - 1) * limit

    #  COMPANY OPPORTUNITIES QUERY
    company_query = db.query(
        models.Opportunity.id,
        models.Opportunity.title,
        models.Company.company_name,
        models.Company.id.label("company_id"),
        models.Company.profile_picture.label("company_logo"),
        models.Opportunity.salary_min,
        models.Opportunity.salary_max,
        models.Opportunity.currency,
        models.Opportunity.period,
        models.Opportunity.description,
        models.Opportunity.type,
        models.Opportunity.field,
        models.Opportunity.is_open,
        models.Opportunity.created_at,
        models.Opportunity.application_url,
        literal("company").label("source")
    ).join(
        models.Company,
        models.Opportunity.company_id == models.Company.id
    ).filter(
        models.Opportunity.is_open.is_(True)
    )

    # PLATFORM OPPORTUNITIES QUERY
    platform_query = db.query(
        models.PlatformOpportunity.id,
        models.PlatformOpportunity.title,
        models.PlatformOpportunity.company_name,
        literal(None).label("company_id"),
        literal(None).label("company_logo"),
        models.PlatformOpportunity.salary_min,
        models.PlatformOpportunity.salary_max,
        models.PlatformOpportunity.currency,
        models.PlatformOpportunity.period,
        models.PlatformOpportunity.description,
        models.PlatformOpportunity.type,
        models.PlatformOpportunity.field,
        models.PlatformOpportunity.is_open,
        models.PlatformOpportunity.created_at,
        models.PlatformOpportunity.application_url,
        literal("platform").label("source")
    ).filter(
        models.PlatformOpportunity.is_open.is_(True)
    )

    # APPLY ALL FILTERS AT DB LEVEL 
    if keyword:
        company_query = company_query.filter(
            models.Opportunity.title.ilike(f"%{keyword}%")
        )
        platform_query = platform_query.filter(
            models.PlatformOpportunity.title.ilike(f"%{keyword}%")
        )

    if type:
        company_query = company_query.filter(models.Opportunity.type == type)
        platform_query = platform_query.filter(models.PlatformOpportunity.type == type)

    if field:
        company_query = company_query.filter(models.Opportunity.field == field)
        platform_query = platform_query.filter(models.PlatformOpportunity.field == field)

    if company_name:
        company_query = company_query.filter(
            models.Company.company_name.ilike(f"%{company_name}%")
        )
        platform_query = platform_query.filter(
            models.PlatformOpportunity.company_name.ilike(f"%{company_name}%")
        )

    if min_salary is not None:
        company_query = company_query.filter(models.Opportunity.salary_min >= min_salary)
        platform_query = platform_query.filter(models.PlatformOpportunity.salary_min >= min_salary)

    if max_salary is not None:
        company_query = company_query.filter(models.Opportunity.salary_max <= max_salary)
        platform_query = platform_query.filter(models.PlatformOpportunity.salary_max <= max_salary)

# COMBINE AT DB LEVEL 
    combined = union_all(
        company_query.statement,
        platform_query.statement
    ).alias("combined_opportunities")

    #  SORT AND PAGINATE AT DB LEVEL 
    final_query = db.execute(
        select(combined).order_by(combined.c.created_at.desc()).offset(skip).limit(limit)
    ).fetchall()
    return [
        schemas.UnifiedOpportunityRead(
            id=row.id,
            title=row.title,
            company_name=row.company_name,
            company_id=getattr(row, 'company_id', None),
            company_logo=getattr(row, 'company_logo', None),
            salary_min=row.salary_min,
            salary_max=row.salary_max,
            currency=row.currency,
            period=row.period,
            description=row.description,
            type=row.type,
            field=row.field,
            is_open=row.is_open,
            created_at=row.created_at,
            source=row.source,
            application_url=row.application_url
        )
        for row in final_query
    ]