from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime

import models
from database import get_db
from auth import get_current_user
from schemas import (
    NodeResourceCreate,
    NodeProgressCreate,
    ProgressCreate,           # kept for legacy step-based progress
)

router = APIRouter(
    prefix="/learning",
    tags=["Learning"]
)

db_dependency = Annotated[Session, Depends(get_db)]
current_user_dependency = Annotated[models.User, Depends(get_current_user)]


# ── Helpers ───────────────────────────────────────────────────────────────────

def _node_dict(n: models.TopicNode) -> dict:
    return {
        "id":          n.id,
        "label":       n.label,
        "level_name":  n.level_name,
        "parent_id":   n.parent_id,
        "is_leaf":     n.is_leaf,
        "node_type":   n.node_type,   # 'choice' | 'auto'
        "description": n.description,
        "difficulty":  n.difficulty,
        "icon":        n.icon,
    }


def _resource_dict(r: models.NodeResource) -> dict:
    return {
        "id":            r.id,
        "node_id":       r.node_id,
        "title":         r.title,
        "url":           r.url,
        "type":          r.type,
        "platform":      r.platform,
        "difficulty":    r.difficulty,
        "display_order": r.display_order,
    }


def build_full_path(node: models.TopicNode, db: Session) -> list:
    """Walk up the tree to build the full path from root to this node."""
    path = []
    current = node
    while current:
        path.append(_node_dict(current))
        current = db.query(models.TopicNode).filter(
            models.TopicNode.id == current.parent_id
        ).first() if current.parent_id else None
    return list(reversed(path))


# ── Student — Browse & Navigate ───────────────────────────────────────────────

@router.get("/fields")
def get_fields(db: db_dependency, current_user: current_user_dependency):
    """Get all root nodes (fields: Backend, Frontend, AI…)"""
    fields = db.query(models.TopicNode).filter(
        models.TopicNode.parent_id.is_(None)
    ).order_by(models.TopicNode.label).all()
    return [_node_dict(f) for f in fields]


@router.get("/nodes/{node_id}/children")
def get_children(
    node_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Get next choices after selecting a node.
    Also resolves 'auto' nodes – injects them automatically before returning
    the next 'choice' batch to the student.
    """
    node = db.query(models.TopicNode).filter(models.TopicNode.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")

    children = db.query(models.TopicNode).filter(
        models.TopicNode.parent_id == node_id
    ).all()

    # Separate auto-injected nodes from user-choice nodes
    auto_nodes   = [c for c in children if c.node_type == "auto"]
    choice_nodes = [c for c in children if c.node_type == "choice"]

    return {
        "current":       _node_dict(node),
        "auto_injected": [_node_dict(a) for a in auto_nodes],   # shown inline, not as choices
        "children":      [_node_dict(c) for c in choice_nodes], # user picks one
    }


@router.get("/nodes/{node_id}/resources")
def get_node_resources(
    node_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Get resources for a node, ordered by difficulty (Beginner → Intermediate → Advanced)."""
    node = db.query(models.TopicNode).filter(models.TopicNode.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")

    DIFF_ORDER = {"Beginner": 0, "Intermediate": 1, "Advanced": 2}
    resources = sorted(
        node.resources,
        key=lambda r: (DIFF_ORDER.get(r.difficulty, 0), r.display_order)
    )

    # Node progress for this student
    prog = db.query(models.StudentNodeProgress).filter(
        models.StudentNodeProgress.student_id == current_user.id,
        models.StudentNodeProgress.node_id == node_id
    ).first()

    return {
        "node":         _node_dict(node),
        "full_path":    build_full_path(node, db),
        "is_completed": prog.is_completed if prog else False,
        "completed_at": prog.completed_at if prog else None,
        "resources":    [_resource_dict(r) for r in resources],
    }


@router.get("/nodes/{node_id}/steps")
def get_steps(
    node_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Legacy: get roadmap steps for a leaf node (kept for backward compat).
    New system uses get_node_resources instead.
    """
    node = db.query(models.TopicNode).filter(models.TopicNode.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")
    if not node.is_leaf:
        raise HTTPException(status_code=400, detail="This node has more choices, it is not a leaf")

    steps = db.query(models.RoadmapStep).filter(
        models.RoadmapStep.node_id == node_id
    ).order_by(models.RoadmapStep.order).all()

    step_ids = [s.id for s in steps]
    progress = db.query(models.StudentStepProgress).filter(
        models.StudentStepProgress.student_id == current_user.id,
        models.StudentStepProgress.step_id.in_(step_ids)
    ).all()
    completed_step_ids = {p.step_id for p in progress if p.is_completed}

    total     = len(steps)
    completed = len(completed_step_ids)

    difficulty_map = {"Easy": 1, "Intermediate": 2, "Hard": 3}
    difficulties = [difficulty_map.get(s.skill.difficulty, 2) for s in steps if s.skill]
    avg_diff_num = round(sum(difficulties) / len(difficulties), 1) if difficulties else 0
    avg_diff_label = "Easy" if avg_diff_num <= 1.5 else ("Intermediate" if avg_diff_num <= 2.5 else "Hard")
    total_hours = sum(s.skill.estimated_hours for s in steps if s.skill)

    return {
        "path": build_full_path(node, db),
        "completion": {
            "total":      total,
            "completed":  completed,
            "percentage": round((completed / total) * 100) if total > 0 else 0
        },
        "difficulty_summary": {
            "average_label":          avg_diff_label if difficulties else None,
            "average_score":          avg_diff_num,
            "total_estimated_hours":  total_hours
        },
        "steps": [
            {
                "id":              s.id,
                "order":           s.order,
                "title":           s.title,
                "description":     s.description,
                "why_it_matters":  s.why_it_matters,
                "difficulty":      s.skill.difficulty if s.skill else None,
                "estimated_hours": s.skill.estimated_hours if s.skill else None,
                "is_completed":    s.id in completed_step_ids,
                "completed_at":    next(
                    (p.completed_at for p in progress if p.step_id == s.id), None
                ),
                "resources": [
                    {
                        "id":       r.id,
                        "title":    r.title,
                        "url":      r.url,
                        "type":     r.type,
                        "platform": r.platform
                    }
                    for r in s.resources
                ]
            }
            for s in steps
        ]
    }


# ── Student — Progress Tracking ───────────────────────────────────────────────

@router.post("/nodes/{node_id}/complete")
def mark_node_complete(
    node_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Mark a roadmap node as completed."""
    node = db.query(models.TopicNode).filter(models.TopicNode.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")

    prog = db.query(models.StudentNodeProgress).filter(
        models.StudentNodeProgress.student_id == current_user.id,
        models.StudentNodeProgress.node_id == node_id
    ).first()

    if prog:
        prog.is_completed = True
        prog.completed_at = datetime.utcnow()
    else:
        db.add(models.StudentNodeProgress(
            student_id=current_user.id,
            node_id=node_id,
            is_completed=True,
            completed_at=datetime.utcnow()
        ))
    db.commit()
    return {"message": "Node marked as completed"}


@router.delete("/nodes/{node_id}/complete")
def unmark_node_complete(
    node_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Unmark a roadmap node as completed."""
    prog = db.query(models.StudentNodeProgress).filter(
        models.StudentNodeProgress.student_id == current_user.id,
        models.StudentNodeProgress.node_id == node_id
    ).first()
    if prog:
        prog.is_completed = False
        prog.completed_at = None
        db.commit()
    return {"message": "Node unmarked"}


# ── Student — Enrollment & My Paths ──────────────────────────────────────────

@router.post("/enroll/{node_id}")
def enroll_in_path(
    node_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Enroll a student in a learning path (leaf node)."""
    node = db.query(models.TopicNode).filter(models.TopicNode.id == node_id).first()
    if not node:
        raise HTTPException(status_code=404, detail="Node not found")

    existing = db.query(models.StudentPath).filter(
        models.StudentPath.student_id == current_user.id,
        models.StudentPath.node_id == node_id
    ).first()

    if not existing:
        db.add(models.StudentPath(
            student_id=current_user.id,
            node_id=node_id
        ))
        db.commit()

    return {"message": "Enrolled successfully"}


@router.get("/my-paths")
def get_my_paths(db: db_dependency, current_user: current_user_dependency):
    """Get all paths the student is enrolled in with completion stats."""
    paths = db.query(models.StudentPath).filter(
        models.StudentPath.student_id == current_user.id
    ).all()

    result = []
    for path in paths:
        node = path.node
        if not node:
            continue

        # Collect all nodes in the full path branch
        full_path = build_full_path(node, db)
        all_node_ids = [n["id"] for n in full_path]

        completed = db.query(models.StudentNodeProgress).filter(
            models.StudentNodeProgress.student_id == current_user.id,
            models.StudentNodeProgress.node_id.in_(all_node_ids),
            models.StudentNodeProgress.is_completed.is_(True)
        ).count()

        total = len(all_node_ids)

        result.append({
            "path_id":     path.id,
            "node_id":     node.id,
            "enrolled_at": path.created_at,
            "full_path":   full_path,
            "completion":  {
                "total":      total,
                "completed":  completed,
                "percentage": round((completed / total) * 100) if total > 0 else 0
            }
        })

    return result


# ── Legacy step-based progress (kept for backward compat) ────────────────────

@router.post("/progress")
def mark_step_complete(
    data: ProgressCreate,
    db: db_dependency,
    current_user: current_user_dependency
):
    existing_path = db.query(models.StudentPath).filter(
        models.StudentPath.student_id == current_user.id,
        models.StudentPath.node_id == data.node_id
    ).first()
    if not existing_path:
        db.add(models.StudentPath(
            student_id=current_user.id,
            node_id=data.node_id
        ))

    progress = db.query(models.StudentStepProgress).filter(
        models.StudentStepProgress.student_id == current_user.id,
        models.StudentStepProgress.step_id == data.step_id
    ).first()

    if progress:
        progress.is_completed = True
        progress.completed_at = datetime.utcnow()
    else:
        db.add(models.StudentStepProgress(
            student_id=current_user.id,
            step_id=data.step_id,
            is_completed=True,
            completed_at=datetime.utcnow()
        ))

    db.commit()
    return {"message": "Step marked as completed"}


@router.delete("/progress/{step_id}")
def unmark_step(
    step_id: int,
    db: db_dependency,
    current_user: current_user_dependency
):
    progress = db.query(models.StudentStepProgress).filter(
        models.StudentStepProgress.student_id == current_user.id,
        models.StudentStepProgress.step_id == step_id
    ).first()
    if not progress:
        raise HTTPException(status_code=404, detail="Progress not found")
    progress.is_completed = False
    progress.completed_at = None
    db.commit()
    return {"message": "Step unmarked"}