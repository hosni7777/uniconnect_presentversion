from typing import Annotated
from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from limiter import limiter
from dotenv import load_dotenv
import os
import asyncio
from database import get_db, SessionLocal
import threading
from schemas import (
    TopicNodeCreate,
    TopicNodeUpdate,
    RoadmapStepCreate,
    RoadmapStepUpdate,
    StepResourceCreate,
    NodeResourceCreate,
)

import models
import schemas
import exceptions
from schemas import LearningSkillCreate
import auth
from auth import get_current_user
from scraper.scraper_service import run_scraper, cancel_event
from scraper.scraper_scheduler import stop_scraping

load_dotenv()

router = APIRouter(
    prefix="/admin",
    tags=["Admin"]
)

db_dependency = Annotated[Session, Depends(get_db)]
current_user_dependency = Annotated[models.User, Depends(get_current_user)]


# ── Admin guard ───────────────────────────────────────────────────────
def require_admin(current_user: models.User):
    if current_user.role != "admin":
        exceptions.raise_forbidden_exception("Only admins can perform this action")


# ── SCRAPE TRIGGER ────────────────────────────────────────────────────

@router.post("/scrape/trigger")
async def trigger_scrape(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Manually trigger the scraper — admin only."""
    require_admin(current_user)

    cancel_event.clear()
    def run_in_thread():
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        thread_db = SessionLocal()
        try:
            loop.run_until_complete(run_scraper(thread_db))
        finally:
            thread_db.close()
            loop.close()

    thread = threading.Thread(target=run_in_thread, daemon=True)
    thread.start()

    return {"message": "Scraper started in background."}

@router.post("/scrape/stop")
def stop_scraper_task(current_user: current_user_dependency):
    """
    Stop the current scraping process and pause the schedule — admin only.
    """
    require_admin(current_user)
    stop_scraping()
    return {"message": "Scraping cancellation signaled and automated task paused."}


# ── CREATE ADMIN ──────────────────────────────────────────────────────
@router.post("/create-admin")
@limiter.limit("3/hour")
def create_admin(
    request: Request,
    secret: str,
    user_data: schemas.AdminCreate,
    db: db_dependency
):
    """Create an admin account using a secret key."""
    import hmac
    expected = os.getenv("ADMIN_CREATE_SECRET", "")
    if not expected or not hmac.compare_digest(secret, expected):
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


# ── GET ALL PENDING COMPANIES ─────────────────────────────────────────
@router.get("/companies/pending", response_model=list[schemas.CompanyRead])
def get_pending_companies(
    db: db_dependency,
    current_user: current_user_dependency
):
    """Get all companies waiting for approval."""
    require_admin(current_user)
    return db.query(models.Company).filter(models.Company.is_approved == False).all()


# ── APPROVE COMPANY ───────────────────────────────────────────────────
@router.patch("/companies/{company_id}/approve", response_model=schemas.CompanyRead)
def approve_company(
    company_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Admin approves a company to post opportunities."""
    require_admin(current_user)

    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if not company:
        exceptions.raise_not_found_exception("Company not found")

    company.is_approved = True
    db.commit()
    db.refresh(company)
    return company


# ── REJECT COMPANY ────────────────────────────────────────────────────
@router.patch("/companies/{company_id}/reject", response_model=schemas.CompanyRead)
def reject_company(
    company_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Admin rejects a company."""
    require_admin(current_user)

    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if not company:
        exceptions.raise_not_found_exception("Company not found")

    company.is_approved = False
    db.commit()
    db.refresh(company)
    return company


# ── GET COMPANY COUNT ─────────────────────────────────────────────────
@router.get("/companies/count")
def get_companies_count(
    db: db_dependency,
    current_user: current_user_dependency,
    search: str = None,
    field: str = None,
    is_approved: bool = None
):
    """Get total count of companies with optional filtering."""
    require_admin(current_user)

    query = db.query(models.Company)

    if search:
        query = query.filter(models.Company.company_name.ilike(f"%{search}%"))
    if field:
        query = query.filter(models.Company.field_of_work.ilike(f"%{field}%"))
    if is_approved is not None:
        query = query.filter(models.Company.is_approved == is_approved)

    return {"count": query.count()}


# ── GET ALL COMPANIES WITH FILTERS ───────────────────────────────────────────────
@router.get("/companies", response_model=list[schemas.CompanyRead])
def get_all_companies(
    db: db_dependency,
    current_user: current_user_dependency,
    page: int = 1,
    limit: int = 10,
    search: str = None,
    field: str = None,
    is_approved: bool = None
):
    """Get all companies with optional filtering by name, field, and approval status."""
    require_admin(current_user)
    skip = (page - 1) * limit

    query = db.query(models.Company)

    if search:
        query = query.filter(models.Company.company_name.ilike(f"%{search}%"))
    if field:
        query = query.filter(models.Company.field_of_work.ilike(f"%{field}%"))
    if is_approved is not None:
        query = query.filter(models.Company.is_approved == is_approved)

    return query.offset(skip).limit(limit).all()


# ── CREATE COMPANY ────────────────────────────────────────────────────
@router.post("/companies", response_model=schemas.CompanyRead)
def admin_create_company(
    company_data: schemas.CompanyCreate,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Admin creates a new company account."""
    require_admin(current_user)

    if db.query(models.Company).filter(models.Company.id == current_user.id).first():
        exceptions.raise_conflict_exception("Company already exists")

    company = models.Company(**company_data.model_dump())
    db.add(company)
    db.commit()
    db.refresh(company)
    return company


# ── UPDATE COMPANY ────────────────────────────────────────────────────
@router.patch("/companies/{company_id}", response_model=schemas.CompanyRead)
def admin_update_company(
    company_id: int,
    company_data: schemas.CompanyUpdate,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Admin updates a company (approval status, details, etc.)."""
    require_admin(current_user)

    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if not company:
        exceptions.raise_not_found_exception("Company not found")

    for key, value in company_data.model_dump(exclude_none=True).items():
        setattr(company, key, value)

    db.commit()
    db.refresh(company)
    return company


# ── DELETE COMPANY ────────────────────────────────────────────────────
@router.delete("/companies/{company_id}", status_code=204)
def admin_delete_company(
    company_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Admin deletes a company."""
    require_admin(current_user)

    company = db.query(models.Company).filter(models.Company.id == company_id).first()
    if not company:
        exceptions.raise_not_found_exception("Company not found")

    db.delete(company)
    db.commit()


# ── GET STUDENT COUNT ─────────────────────────────────────────────────
@router.get("/students/count")
def get_students_count(
    db: db_dependency,
    current_user: current_user_dependency,
    search: str = None,
    field: str = None
):
    """Get total count of students with optional filtering."""
    require_admin(current_user)

    query = db.query(models.Student)

    if search:
        query = query.filter(models.Student.full_name.ilike(f"%{search}%"))
    if field:
        query = query.filter(models.Student.field_of_study.ilike(f"%{field}%"))

    return {"count": query.count()}


# ── GET ALL STUDENTS WITH FILTERS ────────────────────────────────────────────────
@router.get("/students", response_model=list[schemas.StudentRead])
def get_all_students(
    db: db_dependency,
    current_user: current_user_dependency,
    page: int = 1,
    limit: int = 10,
    search: str = None,
    field: str = None
):
    """Get all students with optional filtering by name and field of study."""
    require_admin(current_user)
    skip = (page - 1) * limit

    query = db.query(models.Student)

    if search:
        query = query.filter(models.Student.full_name.ilike(f"%{search}%"))
    if field:
        query = query.filter(models.Student.field_of_study.ilike(f"%{field}%"))

    return query.offset(skip).limit(limit).all()


# ── UPDATE STUDENT ────────────────────────────────────────────────────
@router.patch("/students/{student_id}", response_model=schemas.StudentRead)
def admin_update_student(
    student_id: int,
    student_data: schemas.StudentUpdate,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Admin updates a student profile."""
    require_admin(current_user)

    student = db.query(models.Student).filter(models.Student.id == student_id).first()
    if not student:
        exceptions.raise_not_found_exception("Student not found")

    for key, value in student_data.model_dump(exclude_none=True).items():
        setattr(student, key, value)

    db.commit()
    db.refresh(student)
    return student


# ── DELETE STUDENT ────────────────────────────────────────────────────
@router.delete("/students/{student_id}", status_code=204)
def admin_delete_student(
    student_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Admin deletes a student."""
    require_admin(current_user)

    student = db.query(models.Student).filter(models.Student.id == student_id).first()
    if not student:
        exceptions.raise_not_found_exception("Student not found")

    db.delete(student)
    db.commit()


# ── POST PLATFORM OPPORTUNITY ─────────────────────────────────────────
@router.post("/platform-opportunities", response_model=schemas.PlatformOpportunityRead)
def admin_post_platform_opportunity(
    opportunity_data: schemas.PlatformOpportunityCreate,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Admin posts a platform opportunity with just a company name."""
    require_admin(current_user)
    opportunity = models.PlatformOpportunity(**opportunity_data.model_dump())
    db.add(opportunity)
    db.commit()
    db.refresh(opportunity)
    return opportunity


# ── GET ALL PLATFORM OPPORTUNITIES ───────────────────────────────────
@router.get("/platform-opportunities", response_model=list[schemas.PlatformOpportunityRead])
def get_platform_opportunities(
    db: db_dependency,
    current_user: current_user_dependency,
    page: int = 1,
    limit: int = 10
):
    """Get all platform opportunities."""
    require_admin(current_user)
    skip = (page - 1) * limit
    return db.query(models.PlatformOpportunity).offset(skip).limit(limit).all()


# ── DELETE PLATFORM OPPORTUNITY ───────────────────────────────────────
@router.delete("/platform-opportunities/{opportunity_id}", status_code=204)
def delete_platform_opportunity(
    opportunity_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Admin deletes a platform opportunity."""
    require_admin(current_user)

    opportunity = db.query(models.PlatformOpportunity).filter(
        models.PlatformOpportunity.id == opportunity_id
    ).first()
    if not opportunity:
        exceptions.raise_not_found_exception("Opportunity not found")

    db.delete(opportunity)
    db.commit()


# ── TOGGLE PLATFORM OPPORTUNITY STATUS ───────────────────────────────
@router.patch("/platform-opportunities/{opportunity_id}/status", response_model=schemas.PlatformOpportunityRead)
def toggle_platform_opportunity_status(
    opportunity_id: int,
    is_open: bool,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Admin opens or closes a platform opportunity."""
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


# ── DELETE USER ───────────────────────────────────────────────────────
@router.delete("/users/{user_id}", status_code=204)
def delete_user(
    user_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Admin deletes a user."""
    require_admin(current_user)

    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        exceptions.raise_not_found_exception("User not found")

    db.delete(user)
    db.commit()


# ── GET ALL USERS ─────────────────────────────────────────────────────
@router.get("/users", response_model=list[schemas.UserRead])
def get_all_users(
    db: db_dependency,
    current_user: current_user_dependency,
    page: int = 1,
    limit: int = 10
):
    """Get all users."""
    require_admin(current_user)
    skip = (page - 1) * limit
    return db.query(models.User).offset(skip).limit(limit).all()


# ── LEARNING HUB ADMIN ────────────────────────────────────────────────────────


# ── LEARNING SKILLS LIBRARY ───────────────────────────────────────────────────

@router.post("/learning/skills", response_model=schemas.LearningSkillRead)
def create_learning_skill(
    data: LearningSkillCreate,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Create a new skill in the global library."""
    require_admin(current_user)
    skill = models.LearningSkill(**data.model_dump())
    db.add(skill)
    db.commit()
    db.refresh(skill)
    return skill

@router.get("/learning/skills", response_model=list[schemas.LearningSkillRead])
def get_learning_skills(
    db: db_dependency,
    current_user: current_user_dependency
):
    """Get all skills from the global library."""
    require_admin(current_user)
    return db.query(models.LearningSkill).all()

@router.delete("/learning/skills/{skill_id}", status_code=204)
def delete_learning_skill(
    skill_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Delete a skill from the library."""
    require_admin(current_user)
    skill = db.query(models.LearningSkill).filter(models.LearningSkill.id == skill_id).first()
    if not skill:
        exceptions.raise_not_found_exception("Skill not found")
    db.delete(skill)
    db.commit()



# ── TOPIC NODES ───────────────────────────────────────────────────────────────

@router.post("/nodes")
@router.post("/learning/nodes")
def create_node(
    data: TopicNodeCreate,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Create a topic node (field, language, framework etc.)"""
    require_admin(current_user)
    node = models.TopicNode(**data.model_dump())
    db.add(node)
    db.commit()
    db.refresh(node)
    return {
        "id":          node.id,
        "label":       node.label,
        "level_name":  node.level_name,
        "parent_id":   node.parent_id,
        "is_leaf":     node.is_leaf,
        "node_type":   node.node_type,
        "description": node.description,
        "difficulty":  node.difficulty,
        "icon":        node.icon,
    }


@router.get("/learning/nodes")
def get_all_nodes(
    db: db_dependency,
    current_user: current_user_dependency
):
    """Get all topic nodes."""
    require_admin(current_user)
    nodes = db.query(models.TopicNode).all()
    return [
        {
            "id":          n.id,
            "label":       n.label,
            "level_name":  n.level_name,
            "parent_id":   n.parent_id,
            "is_leaf":     n.is_leaf,
            "node_type":   n.node_type,
            "description": n.description,
            "difficulty":  n.difficulty,
            "icon":        n.icon,
        }
        for n in nodes
    ]


@router.patch("/nodes/{node_id}")
@router.patch("/learning/nodes/{node_id}")
def update_node(
    node_id: int,
    data: TopicNodeUpdate,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Update a topic node."""
    require_admin(current_user)
    node = db.query(models.TopicNode).filter(models.TopicNode.id == node_id).first()
    if not node:
        exceptions.raise_not_found_exception("Node not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(node, field, value)
    db.commit()
    return {
        "id":         node.id,
        "label":      node.label,
        "level_name": node.level_name,
        "parent_id":  node.parent_id,
        "is_leaf":    node.is_leaf
    }


@router.delete("/nodes/{node_id}")
@router.delete("/learning/nodes/{node_id}")
def delete_node(
    node_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Delete a topic node and all its related content (children, roadmaps, student data)."""
    require_admin(current_user)
    
    try:
        def recursive_delete(target_node_id: int):
            # 1. Find all children first
            children = db.query(models.TopicNode).filter(models.TopicNode.parent_id == target_node_id).all()
            for child in children:
                recursive_delete(child.id)

            # 2. Clean up student data for this node
            db.query(models.StudentPath).filter(models.StudentPath.node_id == target_node_id).delete(synchronize_session=False)

            # 3. Clean up roadmap data for this node
            step_ids = [s[0] for s in db.query(models.RoadmapStep.id).filter(models.RoadmapStep.node_id == target_node_id).all()]
            for sid in step_ids:
                db.query(models.StudentStepProgress).filter(models.StudentStepProgress.step_id == sid).delete(synchronize_session=False)
                db.query(models.StepResource).filter(models.StepResource.step_id == sid).delete(synchronize_session=False)
            
            db.query(models.RoadmapStep).filter(models.RoadmapStep.node_id == target_node_id).delete(synchronize_session=False)

            
            # 4. Delete the node itself
            node = db.query(models.TopicNode).filter(models.TopicNode.id == target_node_id).first()
            if node:
                db.delete(node)

        recursive_delete(node_id)
        db.commit()
        return {"message": "Node and all related content deleted successfully"}

    except Exception as e:
        db.rollback()
        print(f"Deletion error: {str(e)}")
        exceptions.raise_bad_request_exception(f"Could not delete node: {str(e)}")




# ── ROADMAP STEPS ─────────────────────────────────────────────────────────────

@router.post("/steps")
@router.post("/learning/steps")
def create_step(
    data: RoadmapStepCreate,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Add a step to a leaf node."""
    require_admin(current_user)
    node = db.query(models.TopicNode).filter(models.TopicNode.id == data.node_id).first()
    if not node:
        exceptions.raise_not_found_exception("Node not found")
    if not node.is_leaf:
        exceptions.raise_bad_request_exception("Steps can only be added to leaf nodes")
    
    step = models.RoadmapStep(**data.model_dump())
    db.add(step)
    db.commit()
    db.refresh(step)
    
    return {
        "id":             step.id,
        "node_id":        step.node_id,
        "skill_id":       step.skill_id,
        "order":          step.order,
        "title":          step.title,
        "description":    step.description,
        "why_it_matters": step.why_it_matters,
        "skill": {
            "id": step.skill.id,
            "title": step.skill.title,
            "difficulty": step.skill.difficulty,
            "estimated_hours": step.skill.estimated_hours
        } if step.skill else None
    }


@router.get("/learning/steps/{node_id}")
def get_steps_for_node(
    node_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Get all steps for a leaf node."""
    require_admin(current_user)
    steps = db.query(models.RoadmapStep).filter(
        models.RoadmapStep.node_id == node_id
    ).order_by(models.RoadmapStep.order).all()
    return [
        {
            "id":             s.id,
            "node_id":        s.node_id,
            "skill_id":       s.skill_id,
            "order":          s.order,
            "title":          s.title,
            "description":    s.description,
            "why_it_matters": s.why_it_matters,
            "skill": {
                "id": s.skill.id,
                "title": s.skill.title,
                "difficulty": s.skill.difficulty,
                "estimated_hours": s.skill.estimated_hours
            } if s.skill else None
        }
        for s in steps
    ]


@router.patch("/steps/{step_id}")
@router.patch("/learning/steps/{step_id}")
def update_step(
    step_id: int,
    data: RoadmapStepUpdate,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Update a roadmap step."""
    require_admin(current_user)
    step = db.query(models.RoadmapStep).filter(models.RoadmapStep.id == step_id).first()
    if not step:
        exceptions.raise_not_found_exception("Step not found")
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(step, field, value)
    db.commit()
    db.refresh(step)
    
    return {
        "id":             step.id,
        "node_id":        step.node_id,
        "skill_id":       step.skill_id,
        "order":          step.order,
        "title":          step.title,
        "description":    step.description,
        "why_it_matters": step.why_it_matters,
        "skill": {
            "id": step.skill.id,
            "title": step.skill.title,
            "difficulty": step.skill.difficulty,
            "estimated_hours": step.skill.estimated_hours
        } if step.skill else None
    }



@router.delete("/steps/{step_id}", status_code=204)
@router.delete("/learning/steps/{step_id}", status_code=204)
def delete_step(
    step_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Delete a roadmap step and its related progress/resources."""
    require_admin(current_user)
    step = db.query(models.RoadmapStep).filter(models.RoadmapStep.id == step_id).first()
    if not step:
        exceptions.raise_not_found_exception("Step not found")
    
    # Clean up progress and resources
    db.query(models.StudentStepProgress).filter(models.StudentStepProgress.step_id == step_id).delete()
    db.query(models.StepResource).filter(models.StepResource.step_id == step_id).delete()
    
    db.delete(step)
    db.commit()




# ── STEP RESOURCES ────────────────────────────────────────────────────────────

@router.post("/resources")
@router.post("/learning/resources")
def create_resource(
    data: StepResourceCreate,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Add a resource to a step."""
    require_admin(current_user)
    step = db.query(models.RoadmapStep).filter(models.RoadmapStep.id == data.step_id).first()
    if not step:
        exceptions.raise_not_found_exception("Step not found")
    resource = models.StepResource(**data.model_dump())
    db.add(resource)
    db.commit()
    db.refresh(resource)
    return {
        "id":       resource.id,
        "step_id":  resource.step_id,
        "title":    resource.title,
        "url":      resource.url,
        "type":     resource.type,
        "platform": resource.platform
    }


@router.get("/learning/resources/{step_id}")
def get_resources_for_step(
    step_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Get all resources for a step."""
    require_admin(current_user)
    resources = db.query(models.StepResource).filter(
        models.StepResource.step_id == step_id
    ).all()
    return [
        {
            "id":       r.id,
            "step_id":  r.step_id,
            "title":    r.title,
            "url":      r.url,
            "type":     r.type,
            "platform": r.platform
        }
        for r in resources
    ]


@router.delete("/resources/{resource_id}", status_code=204)
@router.delete("/learning/resources/{resource_id}", status_code=204)
def delete_resource(
    resource_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Delete a resource."""
    require_admin(current_user)
    resource = db.query(models.StepResource).filter(
        models.StepResource.id == resource_id
    ).first()
    if not resource:
        exceptions.raise_not_found_exception("Resource not found")
    db.delete(resource)
    db.commit()

@router.post("/learning/fix-db")
def fix_database_schema(
    db: db_dependency,
    current_user: current_user_dependency
):
    """Add missing columns/tables for the new learning hub schema."""
    require_admin(current_user)
    
    from sqlalchemy import text
    
    queries = [
        # Legacy fixes
        "ALTER TABLE roadmap_steps ADD COLUMN IF NOT EXISTS skill_id INTEGER REFERENCES learning_skills(id)",
        "ALTER TABLE roadmap_steps ADD COLUMN IF NOT EXISTS why_it_matters TEXT",
        "ALTER TABLE roadmap_steps ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP",
        # New node fields
        "ALTER TABLE topic_nodes ADD COLUMN IF NOT EXISTS node_type VARCHAR DEFAULT 'choice'",
        "ALTER TABLE topic_nodes ADD COLUMN IF NOT EXISTS description TEXT",
        "ALTER TABLE topic_nodes ADD COLUMN IF NOT EXISTS difficulty VARCHAR DEFAULT 'Beginner'",
        "ALTER TABLE topic_nodes ADD COLUMN IF NOT EXISTS icon VARCHAR",
        # New tables
        """
        CREATE TABLE IF NOT EXISTS node_resources (
            id SERIAL PRIMARY KEY,
            node_id INTEGER NOT NULL REFERENCES topic_nodes(id) ON DELETE CASCADE,
            title VARCHAR NOT NULL,
            url VARCHAR NOT NULL,
            type VARCHAR NOT NULL,
            platform VARCHAR,
            difficulty VARCHAR DEFAULT 'Beginner',
            display_order INTEGER DEFAULT 0
        )
        """,
        """
        CREATE TABLE IF NOT EXISTS student_node_progress (
            id SERIAL PRIMARY KEY,
            student_id INTEGER NOT NULL REFERENCES students(id),
            node_id INTEGER NOT NULL REFERENCES topic_nodes(id) ON DELETE CASCADE,
            is_completed BOOLEAN DEFAULT FALSE,
            completed_at TIMESTAMP,
            UNIQUE(student_id, node_id)
        )
        """,
        # student_paths extra column
        "ALTER TABLE student_paths ADD COLUMN IF NOT EXISTS path_sequence TEXT",
    ]
    
    for q in queries:
        try:
            db.execute(text(q))
            db.commit()
        except Exception as e:
            db.rollback()
            print(f"Query failed: {str(e)}")
            
    return {"message": "Schema fix-up completed successfully."}


# ── Node Resources (new system) ───────────────────────────────────────────────

@router.post("/learning/node-resources")
def create_node_resource(
    data: NodeResourceCreate,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Add a resource to a topic node."""
    require_admin(current_user)
    node = db.query(models.TopicNode).filter(models.TopicNode.id == data.node_id).first()
    if not node:
        exceptions.raise_not_found_exception("Node not found")
    resource = models.NodeResource(**data.model_dump())
    db.add(resource)
    db.commit()
    db.refresh(resource)
    return {
        "id":            resource.id,
        "node_id":       resource.node_id,
        "title":         resource.title,
        "url":           resource.url,
        "type":          resource.type,
        "platform":      resource.platform,
        "difficulty":    resource.difficulty,
        "display_order": resource.display_order,
    }


@router.get("/learning/node-resources/{node_id}")
def get_node_resources(
    node_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Get all resources for a node, ordered by difficulty."""
    require_admin(current_user)
    DIFF_ORDER = {"Beginner": 0, "Intermediate": 1, "Advanced": 2}
    resources = db.query(models.NodeResource).filter(
        models.NodeResource.node_id == node_id
    ).all()
    resources.sort(key=lambda r: (DIFF_ORDER.get(r.difficulty, 0), r.display_order))
    return [
        {
            "id":            r.id,
            "node_id":       r.node_id,
            "title":         r.title,
            "url":           r.url,
            "type":          r.type,
            "platform":      r.platform,
            "difficulty":    r.difficulty,
            "display_order": r.display_order,
        }
        for r in resources
    ]


@router.delete("/learning/node-resources/{resource_id}", status_code=204)
def delete_node_resource(
    resource_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Delete a node resource."""
    require_admin(current_user)
    resource = db.query(models.NodeResource).filter(
        models.NodeResource.id == resource_id
    ).first()
    if not resource:
        exceptions.raise_not_found_exception("Resource not found")
    db.delete(resource)
    db.commit()



@router.post("/learning/install-defaults")
def install_default_curriculum(
    db: db_dependency,
    current_user: current_user_dependency
):
    """Install default top 6 majors, skills, and roadmap options."""
    require_admin(current_user)
    
    # Check if we already have nodes
    existing = db.query(models.TopicNode).count()
    if existing > 0:
        return {"message": "Curriculum already installed or nodes exist."}

    # 1. Create Learning Skills
    skills_data = [
        {"title": "Python Basics", "difficulty": "Easy", "estimated_hours": 10},
        {"title": "Advanced Python", "difficulty": "Intermediate", "estimated_hours": 20},
        {"title": "React Fundamentals", "difficulty": "Intermediate", "estimated_hours": 25},
        {"title": "Node.js Architecture", "difficulty": "Hard", "estimated_hours": 30},
    ]
    skill_objects = {}
    for sk in skills_data:
        skill = models.LearningSkill(**sk)
        db.add(skill)
        db.commit()
        db.refresh(skill)
        skill_objects[sk["title"]] = skill

    # 2. Create Top 6 Majors (Root Nodes)
    majors = ["Backend", "Frontend", "AI / Data Science", "Mobile", "DevOps", "Cyber Security"]
    for major in majors:
        root_node = models.TopicNode(label=major, level_name="Field", is_leaf=False)
        db.add(root_node)
        db.commit()
        db.refresh(root_node)

        # 3. Add Language / Tool Child Nodes
        if major == "Backend":
            child = models.TopicNode(label="Python", level_name="Language", is_leaf=True, parent_id=root_node.id)
            db.add(child)
            db.commit()
            db.refresh(child)
            
            # Add Roadmap Step
            step1 = models.RoadmapStep(
                node_id=child.id,
                skill_id=skill_objects["Python Basics"].id,
                order=1,
                title="Introduction to Python",
                description="Learn the basics of Python syntax, variables, and loops.",
                why_it_matters="Python is the foundation for many backend and AI systems."
            )
            db.add(step1)
            db.commit()

        elif major == "Frontend":
            child = models.TopicNode(label="React", level_name="Library", is_leaf=True, parent_id=root_node.id)
            db.add(child)
            db.commit()
            db.refresh(child)
            
            step1 = models.RoadmapStep(
                node_id=child.id,
                skill_id=skill_objects["React Fundamentals"].id,
                order=1,
                title="React Components",
                description="Understand how to build and compose React components.",
                why_it_matters="Components are the building blocks of any React application."
            )
            db.add(step1)
            db.commit()

    return {"message": "Default curriculum installed successfully."}