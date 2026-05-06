from typing import Annotated
from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session
from fastapi import UploadFile, File
import shutil
import os
import schemas
import models
import exceptions
from database import get_db
from auth import get_current_user
from limiter import limiter

router = APIRouter(
    prefix="/company",
    tags=["Company"]
)

db_dependency = Annotated[Session, Depends(get_db)]
current_user_dependency = Annotated[models.User, Depends(get_current_user)]


# ---------------- CREATE PROFILE ----------------
@router.post("/profile", response_model=schemas.CompanyRead)
def create_company_profile(
    company_data: schemas.CompanyCreate,
    db: db_dependency,
    current_user: current_user_dependency
):
    if current_user.role != "company":
        exceptions.raise_forbidden_exception("Only companies can create a company profile")

    existing = db.query(models.Company).filter(models.Company.id == current_user.id).first()
    if existing:
        exceptions.raise_conflict_exception("Company profile already exists")

    company = models.Company(
        id=current_user.id,
        **company_data.model_dump()
    )
    db.add(company)
    db.commit()
    db.refresh(company)
    return company


# ---------------- READ PROFILE ----------------
@router.get("/profile", response_model=schemas.CompanyRead)
def get_company_profile(
    db: db_dependency,
    current_user: current_user_dependency
):
    if current_user.role != "company":
        exceptions.raise_forbidden_exception("Only companies can access a company profile")

    company = db.query(models.Company).filter(models.Company.id == current_user.id).first()
    if not company:
        exceptions.raise_not_found_exception("Company profile not found")

    return company


# ---------------- PATCH PROFILE ----------------
@router.patch("/profile", response_model=schemas.CompanyRead)
def patch_company_profile(
    company_data: schemas.CompanyUpdate,
    db: db_dependency,
    current_user: current_user_dependency
):
    if current_user.role != "company":
        exceptions.raise_forbidden_exception("Only companies can update a company profile")

    company = db.query(models.Company).filter(models.Company.id == current_user.id).first()
    if not company:
        exceptions.raise_not_found_exception("Company profile not found")

    for key, value in company_data.model_dump(exclude_none=True).items():
        setattr(company, key, value)

    db.commit()
    db.refresh(company)
    return company





# ---------------- POST OPPORTUNITY ----------------
@router.post("/opportunities", response_model=schemas.OpportunitySlimRead)
def create_opportunity(
    opportunity_data: schemas.OpportunityCreate,
    db: db_dependency,
    current_user: current_user_dependency
):
    if current_user.role != "company":
        exceptions.raise_forbidden_exception("Only companies can post opportunities")

    company = db.query(models.Company).filter(models.Company.id == current_user.id).first()
    if not company:
        exceptions.raise_not_found_exception("Company profile not found, create one first")
    if not company.is_approved:
        exceptions.raise_forbidden_exception("Your company account is not yet approved by the admin")
    
    opportunity = models.Opportunity(
        company_id=current_user.id,
        **opportunity_data.model_dump()
    )
    db.add(opportunity)
    db.commit()
    db.refresh(opportunity)
    return opportunity


# ---------------- GET MY OPPORTUNITIES ----------------
@router.get("/opportunities", response_model=list[schemas.OpportunitySlimRead])
def get_company_opportunities(
    db: db_dependency,
    current_user: current_user_dependency,
    page: int = 1,
    limit: int = 10
):
    if current_user.role != "company":
        exceptions.raise_forbidden_exception("Only companies can view their opportunities")

    skip = (page - 1) * limit
    opportunities = db.query(models.Opportunity).filter(
        models.Opportunity.company_id == current_user.id
    ).offset(skip).limit(limit).all()

    return opportunities



# ---------------- UPDATE OPPORTUNITY ----------------
@router.patch("/opportunities/{opportunity_id}", response_model=schemas.OpportunityUpdate)
def update_opportunity(
    opportunity_id: int,
    opportunity_data: schemas.OpportunityUpdate,
    db: db_dependency,
    current_user: current_user_dependency
):
    if current_user.role != "company":
        exceptions.raise_forbidden_exception("Only companies can update opportunities")

    opportunity = db.query(models.Opportunity).filter(
        models.Opportunity.id == opportunity_id,
        models.Opportunity.company_id == current_user.id
    ).first()

    if not opportunity:
        exceptions.raise_not_found_exception("Opportunity not found")

    for key, value in opportunity_data.model_dump(exclude_none=True).items():
        setattr(opportunity, key, value)

    db.commit()
    db.refresh(opportunity)
    return opportunity

# ---------------- DELETE OPPORTUNITY ----------------
@router.delete("/opportunities/{opportunity_id}", status_code=204)
def delete_opportunity(
    opportunity_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    if current_user.role != "company":
        exceptions.raise_forbidden_exception("Only companies can delete opportunities")

    opportunity = db.query(models.Opportunity).filter(
        models.Opportunity.id == opportunity_id,
        models.Opportunity.company_id == current_user.id
    ).first()

    if not opportunity:
        exceptions.raise_not_found_exception("Opportunity not found")

    db.delete(opportunity)
    db.commit()


# ---------------- TOGGLE OPPORTUNITY STATUS ----------------
@router.patch("/opportunities/{opportunity_id}/status", response_model=schemas.OpportunitySlimRead)
def toggle_opportunity_status(
    opportunity_id: int,
    is_open: bool,
    db: db_dependency,
    current_user: current_user_dependency
):
    if current_user.role != "company":
        exceptions.raise_forbidden_exception("Only companies can change opportunity status")

    opportunity = db.query(models.Opportunity).filter(
        models.Opportunity.id == opportunity_id,
        models.Opportunity.company_id == current_user.id
    ).first()

    if not opportunity:
        exceptions.raise_not_found_exception("Opportunity not found")

    opportunity.is_open = is_open
    db.commit()
    db.refresh(opportunity)
    return opportunity


# ---------------- VIEW APPLICANTS ----------------
@router.get("/opportunities/{opportunity_id}/applicants", response_model=list[schemas.ApplicationDetailRead])
def get_applicants(
    opportunity_id: int,
    db: db_dependency,
    current_user: current_user_dependency,
    page: int = 1,
    limit: int = 10
):
    if current_user.role != "company":
        exceptions.raise_forbidden_exception("Only companies can view applicants")

    opportunity = db.query(models.Opportunity).filter(
        models.Opportunity.id == opportunity_id,
        models.Opportunity.company_id == current_user.id
    ).first()

    if not opportunity:
        exceptions.raise_not_found_exception("Opportunity not found")

    skip = (page - 1) * limit
    applications = db.query(models.Application).filter(
        models.Application.opportunity_id == opportunity_id
    ).offset(skip).limit(limit).all()

    return applications


# ================= BROWSE =================


# ---------------- GET STUDENT BY ID ----------------
@router.get("/students/{student_id}", response_model=schemas.StudentRead)
def get_student_by_id(
    student_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    if current_user.role != "company":
        exceptions.raise_forbidden_exception("Only companies can view student profiles")

    student = db.query(models.Student).filter(models.Student.id == student_id).first()
    if not student:
        exceptions.raise_not_found_exception("Student not found")

    return student



# ---------------- SEARCH STUDENTS BY NAME ----------------
@router.get("/search/students", response_model=list[schemas.StudentRead])
def search_students_by_name(
    name: str,
    db: db_dependency,
    current_user: current_user_dependency,
    page: int = 1,
    limit: int = 10
):
    skip = (page - 1) * limit
    students = db.query(models.Student).filter(
        models.Student.full_name.ilike(f"%{name}%")
    ).offset(skip).limit(limit).all()

    return students


# ---------------- SEARCH COMPANIES BY NAME ----------------
@router.get("/search/companies", response_model=list[schemas.CompanyRead])
def search_companies_by_name(
    name: str,
    db: db_dependency,
    current_user: current_user_dependency,
    page: int = 1,
    limit: int = 10
):
    skip = (page - 1) * limit
    companies = db.query(models.Company).filter(
        models.Company.company_name.ilike(f"%{name}%")
    ).offset(skip).limit(limit).all()

    return companies


# ---------------- GET COMPANY BY ID ----------------
@router.get("/{company_id}/opportunities", response_model=list[schemas.OpportunitySlimRead])
def get_company_opportunities_by_id(
    company_id: int,
    db: db_dependency,
    current_user: current_user_dependency,
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=50)
):
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can view company opportunities")

    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if not company:
        exceptions.raise_not_found_exception("Company not found")

    skip = (page - 1) * limit
    opportunities = db.query(models.Opportunity).filter(
        models.Opportunity.company_id == company_id,
        models.Opportunity.is_open.is_(True)
    ).order_by(models.Opportunity.created_at.desc()).offset(skip).limit(limit).all()

    return opportunities


@router.get("/{company_id}", response_model=schemas.CompanyRead)
def get_company_by_id(
    company_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if not company:
        exceptions.raise_not_found_exception("Company not found")
    return company




# ---------------- UPLOAD PROFILE PICTURE ----------------
@router.post("/profile/picture", response_model=schemas.CompanyRead)
@limiter.limit("10/minute")
def upload_company_profile_picture(
    request: Request,
    db: db_dependency,
    current_user: current_user_dependency,
    file: UploadFile = File(...)
):
    """
    Company uploads their profile picture.
    Only image files are allowed.
    """
    if current_user.role != "company":
        exceptions.raise_forbidden_exception("Only companies can upload a profile picture")

    company = db.query(models.Company).filter(models.Company.id == current_user.id).first()
    if not company:
        exceptions.raise_not_found_exception("Company profile not found, create one first")

    # Only allow image files
    if file.content_type not in ["image/jpeg", "image/png", "image/jpg"]:
        exceptions.raise_bad_request_exception("Only JPEG and PNG images are allowed")

    # Enforce 5 MB size limit
    MAX_IMAGE_SIZE = 5 * 1024 * 1024
    contents = file.file.read()
    if len(contents) > MAX_IMAGE_SIZE:
        exceptions.raise_bad_request_exception("Company logo must be smaller than 5 MB")

    # Build file path
    file_name = f"company_pic_{current_user.id}.{file.content_type.split('/')[1]}"
    file_dir = os.path.join("uploads", "companies")
    os.makedirs(file_dir, exist_ok=True)
    file_path = os.path.join(file_dir, file_name)

    # Save file locally
    with open(file_path, "wb") as buffer:
        buffer.write(contents)

    # Build URL
    file_url = f"http://127.0.0.1:8000/uploads/companies/{file_name}"

    # Update company profile
    company.profile_picture = file_url
    db.commit()
    db.refresh(company)
    return company


# ---------------- UPDATE APPLICATION STATUS ----------------
@router.patch("/applications/{application_id}/status", response_model=schemas.ApplicationRead)
def update_application_status(
    application_id: int,
    status: str,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Company accepts or rejects an application.
    Only the company that owns the opportunity can update the status.
    """
    if current_user.role != "company":
        exceptions.raise_forbidden_exception("Only companies can update application status")

    application = db.query(models.Application).join(models.Opportunity).filter(
        models.Application.id == application_id,
        models.Opportunity.company_id == current_user.id
    ).first()

    if not application:
        exceptions.raise_not_found_exception("Application not found")

    if status not in ["pending", "accepted", "rejected"]:
        exceptions.raise_bad_request_exception("Invalid status, must be: pending, accepted, rejected")

    application.status = status
    db.commit()
    db.refresh(application)
    return application
