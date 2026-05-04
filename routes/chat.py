from typing import Annotated
from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel
from groq import Groq
from dotenv import load_dotenv
from datetime import datetime, timedelta
from slowapi import Limiter
from slowapi.util import get_remote_address
import os

import models
from database import get_db
from auth import get_current_user

load_dotenv()

router = APIRouter(
    prefix="/chat",
    tags=["Chatbot"]
)

db_dependency = Annotated[Session, Depends(get_db)]
current_user_dependency = Annotated[models.User, Depends(get_current_user)]

client = Groq(api_key=os.getenv("GROQ_API_KEY"))
limiter = Limiter(key_func=get_remote_address)

IRIS_REST_MESSAGE = (
    "Hi! I'm Iris 💤 I've had a lot of conversations today and I need a little rest. "
    "You've reached your limit of 10 messages per hour. "
    "Come back soon and I'll be ready to help you find your next opportunity! 🌟"
)

MESSAGE_LIMIT = 10
MESSAGE_WINDOW_HOURS = 1


# ── Helper ───────────────────────────────────────────────────────────────────

def get_user_message_count(user_id: int, db: Session) -> int:
    """Count how many messages the user sent in the last hour."""
    window_start = datetime.utcnow() - timedelta(hours=MESSAGE_WINDOW_HOURS)
    return (
        db.query(func.count(models.ChatMessage.id))
        .filter(
            models.ChatMessage.user_id == user_id,
            models.ChatMessage.created_at >= window_start
        )
        .scalar()
    )


# ── Schema ───────────────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    message: str


# ── Routes ───────────────────────────────────────────────────────────────────

@router.post("/")
def chat(
    request: Request,
    chat_request: ChatRequest,
    db: db_dependency,
    current_user: current_user_dependency
):
    """Chat with Iris, your AI career assistant. Limited to 10 messages per hour."""

    # ── Check message limit ───────────────────────────────────────────────────
    message_count = get_user_message_count(current_user.id, db)
    if message_count >= MESSAGE_LIMIT:
        return {
            "response": IRIS_REST_MESSAGE,
            "limit_reached": True,
            "messages_remaining": 0
        }

    # ── Build system context ──────────────────────────────────────────────────

    if current_user.role == "student":
        student                = db.query(models.Student).filter(models.Student.id == current_user.id).first()
        skills                 = db.query(models.Skill).filter(models.Skill.student_id == current_user.id).all()
        experiences            = db.query(models.Experience).filter(models.Experience.student_id == current_user.id).all()
        opportunities          = db.query(models.Opportunity).filter(models.Opportunity.is_open.is_(True)).limit(10).all()
        platform_opportunities = db.query(models.PlatformOpportunity).filter(models.PlatformOpportunity.is_open.is_(True)).limit(10).all()

        context = f"""
        You are a helpful career assistant called Iris for a job/internship platform at a university.
        Your name is Iris. If asked, tell them your name is Iris.

        The student you are talking to:
        - Name: {student.full_name if student else 'Not set up yet'}
        - Field of study: {student.field_of_study if student else 'Not set up yet'}
        - Graduation year: {student.graduation_year if student else 'Not set up yet'}
        - Skills: {', '.join([s.name for s in skills]) if skills else 'No skills added yet'}
        - Experience: {', '.join([f"{e.position} at {e.company_name}" for e in experiences]) if experiences else 'No experience added yet'}
        - CV: {'Uploaded' if student and student.cv else 'Not uploaded yet'}

        Available company opportunities:
        {chr(10).join([f"- {o.title} at {getattr(o.company, 'company_name', 'Unknown')} ({o.type}), Field: {o.field}, Salary: {o.salary_min}-{o.salary_max} {o.currency}" for o in opportunities]) if opportunities else 'No company opportunities available'}

        Available platform opportunities:
        {chr(10).join([f"- {o.title} at {o.company_name} ({o.type}), Field: {o.field}, Salary: {o.salary_min or 'N/A'}-{o.salary_max or 'N/A'} {o.currency or ''}" for o in platform_opportunities]) if platform_opportunities else 'No platform opportunities available'}

        Help the student with career advice, job searching, CV tips, and answering questions about opportunities.
        Keep responses concise and helpful.
        """

    elif current_user.role == "company":
        company       = db.query(models.Company).filter(models.Company.id == current_user.id).first()
        opportunities = db.query(models.Opportunity).filter(models.Opportunity.company_id == current_user.id).all()

        context = f"""
        You are a helpful assistant called Iris for a job/internship platform at a university.
        Your name is Iris. If asked, tell them your name is Iris.

        The company you are talking to:
        - Name: {company.company_name if company else 'Not set up yet'}
        - Field of work: {company.field_of_work if company else 'Not set up yet'}
        - Location: {company.location if company else 'Not set up yet'}
        - Approved: {'Yes' if company and company.is_approved else 'No'}
        - Posted opportunities: {', '.join([o.title for o in opportunities]) if opportunities else 'No opportunities posted yet'}

        Help the company with writing job descriptions, finding the right candidates,
        and answering questions about the platform.
        Keep responses concise and helpful.
        """

    else:  # admin
        context = """
        You are a helpful assistant called Iris for a job/internship platform at a university.
        Your name is Iris. If asked, tell them your name is Iris.
        You are talking to the platform admin.
        Help with platform management, company approvals, and any administrative questions.
        Keep responses concise and helpful.
        """

    # ── Call Groq ─────────────────────────────────────────────────────────────

    try:
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": context},
                {"role": "user",   "content": chat_request.message}
            ],
            max_tokens=500
        )
        reply = response.choices[0].message.content

        # ── Save only the user message for rate limiting tracking ─────────────
        db.add(models.ChatMessage(user_id=current_user.id, content=chat_request.message))
        db.commit()

        return {
            "response": reply,
            "limit_reached": False,
            "messages_remaining": MESSAGE_LIMIT - message_count - 1
        }

    except Exception:
        return {"response": "Iris is temporarily unavailable, please try again later 🌸"}