from typing import Annotated, Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel

import models
import exceptions
import schemas
from database import get_db
from auth import get_current_user

router = APIRouter(
    prefix="/experience",
    tags=["Experience"]
)

db_dependency = Annotated[Session, Depends(get_db)]
current_user_dependency = Annotated[models.User, Depends(get_current_user)]


class ExperienceCreate(BaseModel):
    company_name: str
    position: str
    start_date: str
    end_date: Optional[str] = None
    description: Optional[str] = None
    is_current: Optional[bool] = False

class ExperienceUpdate(BaseModel):
    company_name: Optional[str] = None
    position: Optional[str] = None
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    description: Optional[str] = None
    is_current: Optional[bool] = None


#ADD EXPERIENCE
@router.post("/", response_model=schemas.ExperienceRead)
def add_experience(
    experience_data: ExperienceCreate,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Student adds a work experience.
    """
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can add experience")

    student = db.query(models.Student).filter(models.Student.id == current_user.id).first()
    if not student:
        exceptions.raise_not_found_exception("Student profile not found, create one first")

    experience = models.Experience(
        student_id=current_user.id,
        **experience_data.model_dump()
    )
    db.add(experience)
    db.commit()
    db.refresh(experience)
    return experience


# GET MY EXPERIENCES
@router.get("/", response_model=list[schemas.ExperienceRead])
def get_my_experiences(
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Get all experiences of the authenticated student.
    """
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can view their experience")

    experiences = db.query(models.Experience).filter(
        models.Experience.student_id == current_user.id
    ).all()

    return experiences


#  UPDATE EXPERIENCE
@router.patch("/{experience_id}", response_model=schemas.ExperienceRead)
def update_experience(
    experience_id: int,
    experience_data: ExperienceUpdate,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Student updates a specific experience.
    """
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can update their experience")

    experience = db.query(models.Experience).filter(
        models.Experience.id == experience_id,
        models.Experience.student_id == current_user.id
    ).first()

    if not experience:
        exceptions.raise_not_found_exception("Experience not found")

    for key, value in experience_data.model_dump(exclude_none=True).items():
        setattr(experience, key, value)

    db.commit()
    db.refresh(experience)
    return experience


#  DELETE EXPERIENCE 
@router.delete("/{experience_id}", status_code=204)
def delete_experience(
    experience_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Student deletes a specific experience.
    """
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can delete their experience")

    experience = db.query(models.Experience).filter(
        models.Experience.id == experience_id,
        models.Experience.student_id == current_user.id
    ).first()

    if not experience:
        exceptions.raise_not_found_exception("Experience not found")

    db.delete(experience)
    db.commit()