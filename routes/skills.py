from typing import Annotated
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

import schemas
import models
import exceptions
from database import get_db
from auth import get_current_user

router = APIRouter(
    prefix="/skills",
    tags=["Skills"]
)

db_dependency = Annotated[Session, Depends(get_db)]
current_user_dependency = Annotated[models.User, Depends(get_current_user)]


# ADD SKILL 
@router.post("/", response_model=schemas.SkillRead)
def add_skill(
    name: str,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Student adds a skill to their profile.
    """
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can add skills")

    student = db.query(models.Student).filter(models.Student.id == current_user.id).first()
    if not student:
        exceptions.raise_not_found_exception("Student profile not found, create one first")

    # Check if skill already exists
    existing = db.query(models.Skill).filter(
        models.Skill.student_id == current_user.id,
        models.Skill.name == name
    ).first()
    if existing:
        exceptions.raise_conflict_exception("Skill already exists")

    skill = models.Skill(
        student_id=current_user.id,
        name=name
    )
    db.add(skill)
    db.commit()
    db.refresh(skill)
    return skill


# ---------------- GET MY SKILLS ----------------
@router.get("/", response_model=list[schemas.SkillRead])
def get_my_skills(
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Get all skills of the authenticated student.
    """
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can view their skills")

    skills = db.query(models.Skill).filter(
        models.Skill.student_id == current_user.id
    ).all()

    return skills


# ---------------- DELETE SKILL ----------------
@router.delete("/{skill_id}", status_code=204)
def delete_skill(
    skill_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Student removes a skill from their profile.
    """
    if current_user.role != "student":
        exceptions.raise_forbidden_exception("Only students can delete their skills")

    skill = db.query(models.Skill).filter(
        models.Skill.id == skill_id,
        models.Skill.student_id == current_user.id
    ).first()

    if not skill:
        exceptions.raise_not_found_exception("Skill not found")

    db.delete(skill)
    db.commit()