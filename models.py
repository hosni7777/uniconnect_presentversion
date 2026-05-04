from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, func, Boolean
from sqlalchemy.orm import relationship
from database import Base

# USER
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    email = Column(String(100), unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, nullable=False, index=True)
    is_verified = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    student = relationship("Student", back_populates="user", uselist=False, cascade="all, delete-orphan")
    company = relationship("Company", back_populates="user", uselist=False, cascade="all, delete-orphan")


# STUDENT
class Student(Base):
    __tablename__ = "students"

    id = Column(Integer, ForeignKey("users.id"), primary_key=True)
    full_name = Column(String, nullable=False, index=True)
    field_of_study = Column(String, nullable=True)
    graduation_year = Column(Integer, nullable=True)
    contact_email = Column(String, nullable=True)
    contact_phone = Column(String, nullable=True)
    description = Column(String, default="No description", nullable=False)
    bio = Column(String, default="No bio", nullable=False)
    profile_picture = Column(String, nullable=True)

    user = relationship("User", back_populates="student")
    applications = relationship("Application", back_populates="student")
    cv = relationship("CV", back_populates="student", uselist=False, cascade="all, delete-orphan")
    skills = relationship("Skill", back_populates="student", cascade="all, delete-orphan")
    experiences = relationship("Experience", back_populates="student", cascade="all, delete-orphan")


# COMPANY
class Company(Base):
    __tablename__ = "companies"

    id = Column(Integer, ForeignKey("users.id"), primary_key=True)
    company_name = Column(String, nullable=False, index=True)
    field_of_work = Column(String, nullable=True)
    location = Column(String, nullable=True)
    contact_email = Column(String, nullable=True)
    contact_phone = Column(String, nullable=True)
    description = Column(String, default="No description", nullable=False)
    bio = Column(String, default="No bio", nullable=False)
    profile_picture = Column(String, nullable=True)
    is_approved = Column(Boolean, default=False, nullable=False, index=True)

    user = relationship("User", back_populates="company")
    opportunities = relationship("Opportunity", back_populates="company")


# OPPORTUNITY
class Opportunity(Base):
    __tablename__ = "opportunities"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False, index=True)
    salary_min = Column(Integer, nullable=True)
    salary_max = Column(Integer, nullable=True)
    currency = Column(String, default="USD", nullable=True)
    period = Column(String, default="month", nullable=True)
    description = Column(String, default="No description", nullable=False)
    type = Column(String, default="job", nullable=False, index=True)
    field = Column(String, nullable=True, index=True)
    is_open = Column(Boolean, default=True, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    company_id = Column(Integer, ForeignKey("companies.id"), index=True)
    application_url = Column(String, nullable=True)

    company = relationship("Company", back_populates="opportunities")
    applications = relationship("Application", back_populates="opportunity")


# APPLICATION
class Application(Base):
    __tablename__ = "applications"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), index=True)
    opportunity_id = Column(Integer, ForeignKey("opportunities.id"), index=True)
    status = Column(String, default="pending", nullable=False, index=True)
    applied_at = Column(DateTime(timezone=True), server_default=func.now())
    cover_letter = Column(String, nullable=True)

    student = relationship("Student", back_populates="applications")
    opportunity = relationship("Opportunity", back_populates="applications")


# CV
class CV(Base):
    __tablename__ = "cvs"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), unique=True)
    file_path = Column(String, nullable=False)
    uploaded_at = Column(DateTime(timezone=True), server_default=func.now())

    student = relationship("Student", back_populates="cv")


# SKILL
class Skill(Base):
    __tablename__ = "skills"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), index=True)
    name = Column(String, nullable=False, index=True)

    student = relationship("Student", back_populates="skills")


# PLATFORM OPPORTUNITY
class PlatformOpportunity(Base):
    __tablename__ = "platform_opportunities"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False, index=True)
    company_name = Column(String, nullable=False, index=True)
    company_email = Column(String, nullable=True)
    salary_min = Column(Integer, nullable=True)
    salary_max = Column(Integer, nullable=True)
    currency = Column(String, default="USD", nullable=True)
    period = Column(String, default="month", nullable=True)
    description = Column(String, default="No description", nullable=False)
    type = Column(String, default="job", nullable=False, index=True)
    field = Column(String, nullable=True, index=True)
    is_open = Column(Boolean, default=True, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), index=True)
    application_url = Column(String, nullable=True)
    source_company  = Column(String, nullable=True)
    employment_type = Column(String, nullable=True)
    is_scraped      = Column(Boolean, default=False)
class Experience(Base):
    __tablename__ = "experiences"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), index=True)
    company_name = Column(String, nullable=False)
    position = Column(String, nullable=False)
    start_date = Column(String, nullable=False)
    end_date = Column(String, nullable=True)
    description = Column(String, nullable=True)
    is_current = Column(Boolean, default=False, nullable=False)

    student = relationship("Student", back_populates="experiences")



# in models.py
class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id         = Column(Integer, primary_key=True, index=True)
    user_id    = Column(Integer, ForeignKey("users.id"), nullable=False)
    content    = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


# ── Learning Hub ──────────────────────────────────────────────────────────────

class TopicNode(Base):
    __tablename__ = "topic_nodes"

    id          = Column(Integer, primary_key=True, index=True)
    label       = Column(String, nullable=False)
    level_name  = Column(String, nullable=False)
    parent_id   = Column(Integer, ForeignKey("topic_nodes.id"), nullable=True, index=True)
    is_leaf     = Column(Boolean, default=False, nullable=False)
    # 'choice' = user selects this; 'auto' = system injects it automatically
    node_type   = Column(String, default="choice", nullable=False)
    description = Column(Text, nullable=True)
    difficulty  = Column(String, default="Beginner", nullable=True)
    icon        = Column(String, nullable=True)
    created_at  = Column(DateTime, default=datetime.utcnow)

    parent        = relationship("TopicNode", remote_side="TopicNode.id", back_populates="children")
    children      = relationship("TopicNode", back_populates="parent", cascade="all, delete-orphan")
    steps         = relationship("RoadmapStep", back_populates="node", cascade="all, delete-orphan")
    student_paths = relationship("StudentPath", back_populates="node", cascade="all, delete-orphan")
    resources     = relationship("NodeResource", back_populates="node", cascade="all, delete-orphan")
    node_progress = relationship("StudentNodeProgress", back_populates="node", cascade="all, delete-orphan")


class LearningSkill(Base):
    __tablename__ = "learning_skills"

    id               = Column(Integer, primary_key=True, index=True)
    title            = Column(String, nullable=False, unique=True, index=True)
    difficulty       = Column(String, nullable=False) # Easy, Intermediate, Hard
    estimated_hours  = Column(Integer, nullable=False)
    created_at       = Column(DateTime, default=datetime.utcnow)


class RoadmapStep(Base):
    __tablename__ = "roadmap_steps"

    id             = Column(Integer, primary_key=True, index=True)
    node_id        = Column(Integer, ForeignKey("topic_nodes.id"), nullable=False, index=True)
    skill_id       = Column(Integer, ForeignKey("learning_skills.id"), nullable=True, index=True)
    order          = Column(Integer, nullable=False)
    title          = Column(String, nullable=False)
    description    = Column(Text, nullable=False)
    created_at     = Column(DateTime, default=datetime.utcnow)
    why_it_matters = Column(Text, nullable=True)


    node      = relationship("TopicNode", back_populates="steps")
    skill     = relationship("LearningSkill")
    resources = relationship("StepResource", back_populates="step", cascade="all, delete-orphan")
    progress  = relationship("StudentStepProgress", back_populates="step", cascade="all, delete-orphan")




class StepResource(Base):
    __tablename__ = "step_resources"

    id       = Column(Integer, primary_key=True, index=True)
    step_id  = Column(Integer, ForeignKey("roadmap_steps.id"), nullable=False, index=True)
    title    = Column(String, nullable=False)
    url      = Column(String, nullable=False)
    type     = Column(String, nullable=False)
    platform = Column(String, nullable=True)

    step = relationship("RoadmapStep", back_populates="resources")


# ── Node-level Resources (main resource system per spec) ──────────────────────

class NodeResource(Base):
    __tablename__ = "node_resources"

    id            = Column(Integer, primary_key=True, index=True)
    node_id       = Column(Integer, ForeignKey("topic_nodes.id", ondelete="CASCADE"), nullable=False, index=True)
    title         = Column(String, nullable=False)
    url           = Column(String, nullable=False)
    type          = Column(String, nullable=False)    # video, article, course, documentation
    platform      = Column(String, nullable=True)
    difficulty    = Column(String, default="Beginner", nullable=False)  # Beginner, Intermediate, Advanced
    display_order = Column(Integer, default=0)

    node = relationship("TopicNode", back_populates="resources")


class StudentPath(Base):
    __tablename__ = "student_paths"

    id         = Column(Integer, primary_key=True, index=True)
    student_id = Column(Integer, ForeignKey("students.id"), nullable=False, index=True)
    node_id    = Column(Integer, ForeignKey("topic_nodes.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    student = relationship("Student")
    node    = relationship("TopicNode", back_populates="student_paths")



class StudentStepProgress(Base):
    __tablename__ = "student_step_progress"

    id           = Column(Integer, primary_key=True, index=True)
    student_id   = Column(Integer, ForeignKey("students.id"), nullable=False, index=True)
    step_id      = Column(Integer, ForeignKey("roadmap_steps.id", ondelete="CASCADE"), nullable=False, index=True)
    is_completed = Column(Boolean, default=False, nullable=False)
    completed_at = Column(DateTime, nullable=True)

    step = relationship("RoadmapStep", back_populates="progress")


class StudentNodeProgress(Base):
    """Tracks whether a student has 'completed' a given node in their roadmap."""
    __tablename__ = "student_node_progress"

    id           = Column(Integer, primary_key=True, index=True)
    student_id   = Column(Integer, ForeignKey("students.id"), nullable=False, index=True)
    node_id      = Column(Integer, ForeignKey("topic_nodes.id", ondelete="CASCADE"), nullable=False, index=True)
    is_completed = Column(Boolean, default=False, nullable=False)
    completed_at = Column(DateTime, nullable=True)

    node = relationship("TopicNode", back_populates="node_progress")