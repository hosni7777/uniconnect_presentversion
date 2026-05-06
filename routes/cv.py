from typing import Annotated
from fastapi import APIRouter, Depends, UploadFile, File, Request
from sqlalchemy.orm import Session
import shutil
import os

import models
import exceptions
from database import get_db
from auth import get_current_user
import schemas
from limiter import limiter

router = APIRouter(
    prefix="/cv",
    tags=["CV"]
)

db_dependency = Annotated[Session, Depends(get_db)]
current_user_dependency = Annotated[models.User, Depends(get_current_user)]

UPLOAD_DIR = "uploads"


# ---------------- UPLOAD CV ----------------
@router.post("/upload", response_model=schemas.CVRead)
@limiter.limit("10/minute")
def upload_cv(
    request: Request,
    db: db_dependency,
    current_user: current_user_dependency,
    file: UploadFile = File(...)
):
    """
    Student uploads their CV (PDF only).
    If a CV already exists it will be replaced.
    """
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can upload a CV")

    # Check student profile exists
    student = db.query(models.Student).filter(models.Student.id == current_user.id).first()
    if not student:
        exceptions.raise_not_found_exception("Student profile not found, create one first")

    # Only allow PDF files
    if file.content_type != "application/pdf":
        exceptions.raise_bad_request_exception("Only PDF files are allowed")

    # Enforce 10 MB size limit
    MAX_PDF_SIZE = 10 * 1024 * 1024
    contents = file.file.read()
    if len(contents) > MAX_PDF_SIZE:
        exceptions.raise_bad_request_exception("CV must be smaller than 10 MB")

    # Build file path
    file_name = f"cv_{current_user.id}.pdf"
    file_path = os.path.join(UPLOAD_DIR, file_name)

    # Save file locally
    with open(file_path, "wb") as buffer:
        buffer.write(contents)

    # Build URL
    file_url = f"http://127.0.0.1:8000/uploads/{file_name}"

    # Check if CV already exists
    existing_cv = db.query(models.CV).filter(models.CV.student_id == current_user.id).first()

    if existing_cv:
        # Replace existing CV
        existing_cv.file_path = file_url
        db.commit()
        db.refresh(existing_cv)
        return existing_cv
    else:
        # Create new CV
        new_cv = models.CV(
            student_id=current_user.id,
            file_path=file_url
        )
        db.add(new_cv)
        db.commit()
        db.refresh(new_cv)
        return new_cv


# ---------------- GET CV ----------------
@router.get("/", response_model=schemas.CVRead)
def get_cv(
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Get the authenticated student's CV.
    """
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can view their CV")

    cv = db.query(models.CV).filter(models.CV.student_id == current_user.id).first()
    if not cv:
        exceptions.raise_not_found_exception("No CV found, upload one first")

    return cv


# ---------------- DELETE CV ----------------
@router.delete("/", status_code=204)
def delete_cv(
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Delete the authenticated student's CV.
    Removes both the file and the DB record.
    """
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can delete their CV")

    cv = db.query(models.CV).filter(models.CV.student_id == current_user.id).first()
    if not cv:
        exceptions.raise_not_found_exception("No CV found")

    # Delete file from disk
    file_name = f"cv_{current_user.id}.pdf"
    file_path = os.path.join(UPLOAD_DIR, file_name)
    if os.path.exists(file_path):
        os.remove(file_path)

    # Delete from DB
    db.delete(cv)
    db.commit()