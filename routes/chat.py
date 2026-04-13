from typing import Annotated
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel
from groq import Groq
from dotenv import load_dotenv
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


class ChatMessage(BaseModel):
    message: str


#  CHAT 
@router.post("/")
def chat(
    chat_message: ChatMessage,
    db: db_dependency,
    current_user: current_user_dependency
):
    """
    Chat with AI assistant.
    The AI knows about the user's profile and available opportunities.
    """
    if current_user.role == "student":
        student = db.query(models.Student).filter(models.Student.id == current_user.id).first()
        skills = db.query(models.Skill).filter(models.Skill.student_id == current_user.id).all()
        experiences = db.query(models.Experience).filter(models.Experience.student_id == current_user.id).all()
        opportunities = db.query(models.Opportunity).filter(
            models.Opportunity.is_open.is_(True)
        ).limit(10).all()
        platform_opportunities = db.query(models.PlatformOpportunity).filter(
            models.PlatformOpportunity.is_open.is_(True)
        ).limit(10).all()

        context = f"""
        You are a helpful career assistant for a job/internship platform at a university.
        
        The student you are talking to:
        - Name: {student.full_name if student else 'Not set up yet'}
        - Field of study: {student.field_of_study if student else 'Not set up yet'}
        - Graduation year: {student.graduation_year if student else 'Not set up yet'}
        - Skills: {', '.join([s.name for s in skills]) if skills else 'No skills added yet'}
        - Experience: {', '.join([f"{e.position} at {e.company_name}" for e in experiences]) if experiences else 'No experience added yet'}
        - CV: {'Uploaded' if student and student.cv else 'Not uploaded yet'}
        
        Available company opportunities:
        {chr(10).join([f"- {o.title} at {o.company.company_name if o.company else 'Unknown'} ({o.type}), Field: {o.field}, Salary: {o.salary_min} - {o.salary_max} {o.currency}/{o.period}" for o in opportunities]) if opportunities else 'No company opportunities available'}
        
        Available platform opportunities:
        {chr(10).join([f"- {o.title} at {o.company_name} ({o.type}), Field: {o.field}, Salary: {o.salary_min} - {o.salary_max} {o.currency}/{o.period}" for o in platform_opportunities]) if platform_opportunities else 'No platform opportunities available'}
        
        Help the student with career advice, job searching, CV tips, and answering questions about opportunities.
        Keep responses concise and helpful.
        """

    elif current_user.role == "company":
        company = db.query(models.Company).filter(models.Company.id == current_user.id).first()
        opportunities = db.query(models.Opportunity).filter(
            models.Opportunity.company_id == current_user.id
        ).all()

        context = f"""
        You are a helpful assistant for a job/internship platform at a university.
        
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
        You are a helpful assistant for a job/internship platform at a university.
        You are talking to the platform admin.
        Help with platform management, company approvals, and any administrative questions.
        Keep responses concise and helpful.
        """

    try:
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=[
                {"role": "system", "content": context},
                {"role": "user", "content": chat_message.message}
            ],
            max_tokens=500
        )
        return {"response": response.choices[0].message.content}
    except Exception:
        return {"response": "Chatbot is temporarily unavailable, please try again later"}