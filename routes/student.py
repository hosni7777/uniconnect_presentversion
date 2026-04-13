from fastapi import UploadFile, File
import shutil
import os
from typing import Annotated
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

import schemas
import models
import exceptions
from database import get_db
from auth import get_current_user

router = APIRouter(
    prefix="/students",
    tags=["Students"]
)

db_dependency = Annotated[Session, Depends(get_db)]
current_user_dependency = Annotated[models.User, Depends(get_current_user)]


# models.User → expected type
# Depends(get_current_user) → FastAPI runs your auth logic
# CREATE PROFILE
@router.post("/profile", response_model=schemas.StudentRead)
def create_student_profile(
    student_data: schemas.StudentCreate,
    db: db_dependency,
    current_user: current_user_dependency
):
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can create a student profile")

    existing = db.query(models.Student).filter(models.Student.id == current_user.id).first()
    if existing:
        exceptions.raise_conflict_exception("Student profile already exists")

    student = models.Student(
        id=current_user.id,
        **student_data.model_dump()
    )
    db.add(student)
    db.commit()
    db.refresh(student)
    return student


# READ PROFILE
@router.get("/profile", response_model=schemas.StudentRead)
def get_student_profile(
    db: db_dependency,
    current_user: current_user_dependency #return user data from the token and use it to get the student profile
):
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can access a student profile")

    student = db.query(models.Student).filter(models.Student.id == current_user.id).first()
    if not student:
        exceptions.raise_not_found_exception("Student profile not found")

    return student

#ma ela de3e la2n leam provide all the fields
 # UPDATE PROFILE
# @router.put("/profile", response_model=schemas.StudentRead)
# def update_student_profile(
#     student_data: schemas.StudentCreate,
#     db: db_dependency,
#     current_user: current_user_dependency
# ):
#     if current_user.role != "student":
#         exceptions.raise_forbidden_exception("Only students can update a student profile")

#     student = db.query(models.Student).filter(models.Student.id == current_user.id).first()
#     if not student:
#         exceptions.raise_not_found_exception("Student profile not found")

#     for key, value in student_data.model_dump().items():
#         setattr(student, key, value)

#     db.commit()
#     db.refresh(student)
#     return student


# PATCH PROFILE
@router.patch("/profile", response_model=schemas.StudentRead)
def patch_student_profile(
    student_data: schemas.StudentUpdate,
    db: db_dependency,
    current_user: current_user_dependency
):
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can update a student profile")

    student = db.query(models.Student).filter(models.Student.id == current_user.id).first()
    if not student:
        exceptions.raise_not_found_exception("Student profile not found")

    for key, value in student_data.model_dump(exclude_none=True).items():
        setattr(student, key, value)

    db.commit()
    db.refresh(student)
    return student






# SEARCH STUDENTS BY NAME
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

    if not students:
        exceptions.raise_not_found_exception("No students found with that name")

    return students


# SEARCH COMPANIES BY NAME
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

    if not companies:
        exceptions.raise_not_found_exception("No companies found with that name")

    return companies


# GET STUDENT BY ID
@router.get("/{student_id}", response_model=schemas.StudentRead)
def get_student_by_id(
    student_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    student = db.query(models.Student).filter(models.Student.id == student_id).first()
    if not student:
        exceptions.raise_not_found_exception("Student not found")

    return student



# UPLOAD PROFILE PICTURE
@router.post("/profile/picture", response_model=schemas.StudentRead)
def upload_student_profile_picture(
    db: db_dependency,
    current_user: current_user_dependency,
    file: UploadFile = File(...)
):
    """
    Student uploads their profile picture.
    Only image files are allowed.
    """
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can upload a profile picture")

    student = db.query(models.Student).filter(models.Student.id == current_user.id).first()
    if not student:
        exceptions.raise_not_found_exception("Student profile not found, create one first")

    # Only allow image files
    if file.content_type not in ["image/jpeg", "image/png", "image/jpg"]:
        exceptions.raise_bad_request_exception("Only JPEG and PNG images are allowed")

    # Build file path
    file_name = f"student_pic_{current_user.id}.{file.content_type.split('/')[1]}"
    file_path = os.path.join("uploads", file_name)

    # Save file locally
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # Build URL
    file_url = f"http://127.0.0.1:8000/uploads/{file_name}"

    # Update student profile
    student.profile_picture = file_url
    db.commit()
    db.refresh(student)
    return student