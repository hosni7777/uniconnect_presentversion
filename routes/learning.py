from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime

import models
from database import get_db
from auth import get_current_user

router = APIRouter(
    prefix="/learning",
    tags=["Learning"]
)

db_dependency = Annotated[Session, Depends(get_db)]
current_user_dependency = Annotated[models.User, Depends(get_current_user)]


# ── Guards ────────────────────────────────────────────────────────────────────

def _require_student(current_user: models.User, db: Session) -> models.Student:
    if current_user.role != "student":
        raise HTTPException(status_code=403, detail="Only students can access learning paths")
    student = db.query(models.Student).filter(models.Student.id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")
    return student


# ── Helpers ───────────────────────────────────────────────────────────────────

def _get_full_path_nodes(node: models.TopicNode, db: Session) -> list:
    """Walk from node up to root, then reverse — returns [root, ..., node]."""
    path, current = [], node
    while current:
        path.append(current)
        current = db.query(models.TopicNode).filter(
            models.TopicNode.id == current.parent_id
        ).first() if current.parent_id else None
    return list(reversed(path))


# ── Serializers ───────────────────────────────────────────────────────────────

def _node_dict(n: models.TopicNode) -> dict:
    return {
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


def _step_dict(s: models.RoadmapStep, completed_ids: set) -> dict:
    return {
        "id":             s.id,
        "order":          s.order,
        "title":          s.title,
        "description":    s.description,
        "why_it_matters": s.why_it_matters,
        "is_completed":   s.id in completed_ids,
        "resources": [
            {
                "id":       r.id,
                "title":    r.title,
                "url":      r.url,
                "type":     r.type,
                "platform": r.platform,
            }
            for r in sorted(s.resources, key=lambda r: r.id)
        ],
    }


def _breadcrumb(node: models.TopicNode, db: Session) -> list:
    path, current = [], node
    while current:
        path.append(_node_dict(current))
        current = db.query(models.TopicNode).filter(
            models.TopicNode.id == current.parent_id
        ).first() if current.parent_id else None
    return list(reversed(path))


# ── Browse ────────────────────────────────────────────────────────────────────

@router.get("/fields")
def get_fields(db: db_dependency, current_user: current_user_dependency):
    """List all top-level learning fields."""
    fields = db.query(models.TopicNode).filter(
        models.TopicNode.parent_id.is_(None)
    ).order_by(models.TopicNode.label).all()
    return [_node_dict(f) for f in fields]


@router.get("/nodes/{node_id}/children")
def get_children(node_id: int, db: db_dependency, current_user: current_user_dependency):
    """Return the choices available at a given node."""
    node = db.query(models.TopicNode).filter(models.TopicNode.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")

    children = db.query(models.TopicNode).filter(
        models.TopicNode.parent_id == node_id
    ).order_by(models.TopicNode.label).all()

    return {
        "current":  _node_dict(node),
        "is_leaf":  node.is_leaf,
        "children": [_node_dict(c) for c in children],
    }


@router.get("/nodes/{node_id}/roadmap")
def get_roadmap(node_id: int, db: db_dependency, current_user: current_user_dependency):
    """Get the complete roadmap for a leaf node including student progress."""
    node = db.query(models.TopicNode).filter(models.TopicNode.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")
    if not node.is_leaf:
        raise HTTPException(
            status_code=400,
            detail="This node has sub-options. Navigate deeper to reach a specific learning path."
        )

    steps = db.query(models.RoadmapStep).filter(
        models.RoadmapStep.node_id == node_id
    ).order_by(models.RoadmapStep.order).all()

    step_ids = [s.id for s in steps]
    completed_ids = {
        p.step_id
        for p in db.query(models.StudentStepProgress).filter(
            models.StudentStepProgress.student_id == current_user.id,
            models.StudentStepProgress.step_id.in_(step_ids),
            models.StudentStepProgress.is_completed.is_(True)
        ).all()
    } if step_ids else set()

    enrolled = db.query(models.StudentPath).filter(
        models.StudentPath.student_id == current_user.id,
        models.StudentPath.node_id == node_id
    ).first()

    total     = len(steps)
    completed = len(completed_ids)

    return {
        "node":        _node_dict(node),
        "breadcrumb":  _breadcrumb(node, db),
        "is_enrolled": enrolled is not None,
        "completion": {
            "total":      total,
            "completed":  completed,
            "percentage": round((completed / total) * 100) if total else 0,
        },
        "steps": [_step_dict(s, completed_ids) for s in steps],
    }


@router.get("/nodes/{node_id}/full-road")
def get_full_road(node_id: int, db: db_dependency, current_user: current_user_dependency):
    """
    Get the full learning road for a path: every ancestor node from root to
    the selected node, each with its own steps and the student's progress.
    This powers the visual railroad view.
    """
    node = db.query(models.TopicNode).filter(models.TopicNode.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")

    path_nodes = _get_full_path_nodes(node, db)

    # Collect all steps from every node in the path in one pass
    steps_by_node: dict[int, list] = {}
    all_step_ids: list[int] = []
    for pn in path_nodes:
        steps = db.query(models.RoadmapStep).filter(
            models.RoadmapStep.node_id == pn.id
        ).order_by(models.RoadmapStep.order).all()
        steps_by_node[pn.id] = steps
        all_step_ids.extend(s.id for s in steps)

    completed_ids: set[int] = set()
    if all_step_ids:
        completed_ids = {
            p.step_id
            for p in db.query(models.StudentStepProgress).filter(
                models.StudentStepProgress.student_id == current_user.id,
                models.StudentStepProgress.step_id.in_(all_step_ids),
                models.StudentStepProgress.is_completed.is_(True)
            ).all()
        }

    enrolled = db.query(models.StudentPath).filter(
        models.StudentPath.student_id == current_user.id,
        models.StudentPath.node_id == node_id
    ).first()

    stations = []
    for pn in path_nodes:
        steps = steps_by_node[pn.id]
        n_done = sum(1 for s in steps if s.id in completed_ids)
        total  = len(steps)
        stations.append({
            "node": _node_dict(pn),
            "steps": [_step_dict(s, completed_ids) for s in steps],
            "completion": {
                "total":      total,
                "completed":  n_done,
                "percentage": round(n_done / total * 100) if total else 0,
            },
        })

    return {
        "is_enrolled": enrolled is not None,
        "stations":    stations,
    }


# ── Enrollment ────────────────────────────────────────────────────────────────

@router.post("/enroll/{node_id}")
def enroll(node_id: int, db: db_dependency, current_user: current_user_dependency):
    """Enroll the student in a specific learning path (must be a leaf node)."""
    student = _require_student(current_user, db)

    node = db.query(models.TopicNode).filter(models.TopicNode.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")
    if not node.is_leaf:
        raise HTTPException(
            status_code=400,
            detail="You can only enroll in a specific learning path, not a broad field."
        )

    existing = db.query(models.StudentPath).filter(
        models.StudentPath.student_id == student.id,
        models.StudentPath.node_id == node_id
    ).first()
    if existing:
        return {"message": "Already enrolled in this path"}

    db.add(models.StudentPath(student_id=student.id, node_id=node_id))
    db.commit()
    return {"message": "Enrolled successfully"}


@router.delete("/enroll/{node_id}", status_code=204)
def unenroll(node_id: int, db: db_dependency, current_user: current_user_dependency):
    """Unenroll the student from a learning path."""
    student = _require_student(current_user, db)

    path = db.query(models.StudentPath).filter(
        models.StudentPath.student_id == student.id,
        models.StudentPath.node_id == node_id
    ).first()
    if not path:
        raise HTTPException(status_code=404, detail="Not enrolled in this path")

    db.delete(path)
    db.commit()


# ── My Paths ──────────────────────────────────────────────────────────────────

@router.get("/my-paths")
def get_my_paths(db: db_dependency, current_user: current_user_dependency):
    """
    Get all paths the student is enrolled in. Completion is computed across
    ALL stations in the full path (root → leaf), not just the leaf node.
    """
    student = _require_student(current_user, db)

    enrollments = db.query(models.StudentPath).filter(
        models.StudentPath.student_id == student.id
    ).all()

    result = []
    for enrollment in enrollments:
        node = enrollment.node
        if not node:
            continue

        # Walk the full path to count steps from every station
        path_nodes = _get_full_path_nodes(node, db)
        all_step_ids: list[int] = []
        for pn in path_nodes:
            steps = db.query(models.RoadmapStep).filter(
                models.RoadmapStep.node_id == pn.id
            ).all()
            all_step_ids.extend(s.id for s in steps)

        completed = db.query(models.StudentStepProgress).filter(
            models.StudentStepProgress.student_id == student.id,
            models.StudentStepProgress.step_id.in_(all_step_ids),
            models.StudentStepProgress.is_completed.is_(True)
        ).count() if all_step_ids else 0

        total = len(all_step_ids)

        result.append({
            "path_id":     enrollment.id,
            "node_id":     node.id,
            "node_label":  node.label,
            "enrolled_at": enrollment.created_at,
            "breadcrumb":  _breadcrumb(node, db),
            "completion": {
                "total":      total,
                "completed":  completed,
                "percentage": round((completed / total) * 100) if total else 0,
            },
        })

    return result


# ── Progress Tracking ─────────────────────────────────────────────────────────

@router.post("/steps/{step_id}/complete")
def mark_step_complete(step_id: int, db: db_dependency, current_user: current_user_dependency):
    """Mark a roadmap step as completed."""
    student = _require_student(current_user, db)

    step = db.query(models.RoadmapStep).filter(models.RoadmapStep.id == step_id).first()
    if not step:
        raise HTTPException(status_code=404, detail="Step not found")

    # Step's node must be an ancestor-or-equal of at least one enrolled leaf node
    enrollments = db.query(models.StudentPath).filter(
        models.StudentPath.student_id == student.id
    ).all()

    enrolled = False
    for enrollment in enrollments:
        current = enrollment.node
        while current:
            if current.id == step.node_id:
                enrolled = True
                break
            current = db.query(models.TopicNode).filter(
                models.TopicNode.id == current.parent_id
            ).first() if current.parent_id else None
        if enrolled:
            break

    if not enrolled:
        raise HTTPException(
            status_code=400,
            detail="You must be enrolled in a path that includes this step"
        )

    progress = db.query(models.StudentStepProgress).filter(
        models.StudentStepProgress.student_id == student.id,
        models.StudentStepProgress.step_id == step_id
    ).first()

    if progress:
        progress.is_completed = True
        progress.completed_at = datetime.utcnow()
    else:
        db.add(models.StudentStepProgress(
            student_id=student.id,
            step_id=step_id,
            is_completed=True,
            completed_at=datetime.utcnow()
        ))

    db.commit()
    return {"message": "Step marked as completed"}


@router.delete("/steps/{step_id}/complete", status_code=204)
def unmark_step_complete(step_id: int, db: db_dependency, current_user: current_user_dependency):
    """Unmark a roadmap step as completed."""
    student = _require_student(current_user, db)

    progress = db.query(models.StudentStepProgress).filter(
        models.StudentStepProgress.student_id == student.id,
        models.StudentStepProgress.step_id == step_id
    ).first()
    if not progress:
        raise HTTPException(status_code=404, detail="No progress record found for this step")

    progress.is_completed = False
    progress.completed_at = None
    db.commit()
