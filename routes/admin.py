from typing import Annotated
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from dotenv import load_dotenv
import os

import models
import schemas
import exceptions
import auth
from database import get_db
from auth import get_current_user

load_dotenv()

router = APIRouter(
    prefix="/admin",
    tags=["Admin"]
)

db_dependency = Annotated[Session, Depends(get_db)]
current_user_dependency = Annotated[models.User, Depends(get_current_user)]


# admin dependency
def require_admin(current_user: models.User):
    if current_user.role != "admin":
        exceptions.raise_forbidden_exception("Only admins can perform this action")


# CREATE ADMIN 
@router.post("/create-admin")
def create_admin(
    secret: str,
    user_data: schemas.AdminCreate,  
    db: db_dependency
):
    """
    Create an admin account using a secret key.
    Only someone with the secret can create an admin.
    """
    if secret != os.getenv("ADMIN_CREATE_SECRET"):
        exceptions.raise_forbidden_exception("Invalid secret")

    if db.query(models.User).filter(
        (models.User.username == user_data.username) |
        (models.User.email == user_data.email)
    ).first():
        exceptions.raise_conflict_exception("Username or email already exists")

    new_admin = models.User(
        username=user_data.username,
        email=user_data.email,
        password_hash=auth.get_password_hash(user_data.password),
        role="admin",
        is_verified=True
    )
    db.add(new_admin)
    db.commit()
    db.refresh(new_admin)
    return {"message": "Admin created successfully"}


# GET ALL PENDING COMPANIE
@router.get("/companies/pending", response_model=list[schemas.CompanyRead])
def get_pending_companies(
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Get all companies waiting for approval.
    """
    require_admin(current_user)

    companies = db.query(models.Company).filter(
        models.Company.is_approved == False
    ).all()

    return companies


#  APPROVE COMPANY 
@router.patch("/companies/{company_id}/approve", response_model=schemas.CompanyRead)
def approve_company(
    company_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Admin approves a company to post opportunities.
    """
    require_admin(current_user)

    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if not company:
        exceptions.raise_not_found_exception("Company not found")

    company.is_approved = True
    db.commit()
    db.refresh(company)
    return company


# REJECT COMPANY 
@router.patch("/companies/{company_id}/reject", response_model=schemas.CompanyRead)
def reject_company(
    company_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Admin rejects a company.
    """
    require_admin(current_user)

    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if not company:
        exceptions.raise_not_found_exception("Company not found")

    company.is_approved = False
    db.commit()
    db.refresh(company)
    return company


#GET ALL COMPANIES 
@router.get("/companies", response_model=list[schemas.CompanyRead])
def get_all_companies(
    db: db_dependency,
    current_user: current_user_dependency,
    page: int = 1,
    limit: int = 10
):
    """
    Get all companies.
    """
    require_admin(current_user)

    skip = (page - 1) * limit
    companies = db.query(models.Company).offset(skip).limit(limit).all()
    return companies


# GET ALL STUDENTS 
@router.get("/students", response_model=list[schemas.StudentRead])
def get_all_students(
    db: db_dependency,
    current_user: current_user_dependency,
    page: int = 1,
    limit: int = 10
):
    """
    Get all students.
    """
    require_admin(current_user)

    skip = (page - 1) * limit
    students = db.query(models.Student).offset(skip).limit(limit).all()
    return students

#  POST PLATFORM OPPORTUNITY (ADMIN) 
@router.post("/platform-opportunities", response_model=schemas.PlatformOpportunityRead)
def admin_post_platform_opportunity(
    opportunity_data: schemas.PlatformOpportunityCreate,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Admin posts a platform opportunity with just a company name.
    No company account required.
    """
    require_admin(current_user)

    opportunity = models.PlatformOpportunity(
        **opportunity_data.model_dump()
    )
    db.add(opportunity)
    db.commit()
    db.refresh(opportunity)
    return opportunity


# GET ALL PLATFORM OPPORTUNITIES (ADMIN) 
@router.get("/platform-opportunities", response_model=list[schemas.PlatformOpportunityRead])
def get_platform_opportunities(
    db: db_dependency,
    current_user: current_user_dependency,
    page: int = 1,
    limit: int = 10
):
    """
    Get all platform opportunities.
    """
    require_admin(current_user)

    skip = (page - 1) * limit
    opportunities = db.query(models.PlatformOpportunity).offset(skip).limit(limit).all()
    return opportunities


# DELETE PLATFORM OPPORTUNITY (ADMIN) 
@router.delete("/platform-opportunities/{opportunity_id}", status_code=204)
def delete_platform_opportunity(
    opportunity_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Admin deletes a platform opportunity.
    """
    require_admin(current_user)

    opportunity = db.query(models.PlatformOpportunity).filter(
        models.PlatformOpportunity.id == opportunity_id
    ).first()

    if not opportunity:
        exceptions.raise_not_found_exception("Opportunity not found")

    db.delete(opportunity)
    db.commit()


#  TOGGLE PLATFORM OPPORTUNITY STATUS (ADMIN)
@router.patch("/platform-opportunities/{opportunity_id}/status", response_model=schemas.PlatformOpportunityRead)
def toggle_platform_opportunity_status(
    opportunity_id: int,
    is_open: bool,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Admin opens or closes a platform opportunity.
    """
    require_admin(current_user)

    opportunity = db.query(models.PlatformOpportunity).filter(
        models.PlatformOpportunity.id == opportunity_id
    ).first()

    if not opportunity:
        exceptions.raise_not_found_exception("Opportunity not found")

    opportunity.is_open = is_open
    db.commit()
    db.refresh(opportunity)
    return opportunity

#  DELETE USER 
@router.delete("/users/{user_id}", status_code=204)
def delete_user(
    user_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Admin deletes a user.
    """
    require_admin(current_user)

    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        exceptions.raise_not_found_exception("User not found")

    db.delete(user)
    db.commit()


# GET ALL USERS 
@router.get("/users", response_model=list[schemas.UserRead])
def get_all_users(
    db: db_dependency,
    current_user: current_user_dependency,
    page: int = 1,
    limit: int = 10
):
    """
    Get all users.
    """
    require_admin(current_user)

    skip = (page - 1) * limit
    users = db.query(models.User).offset(skip).limit(limit).all()
    return users