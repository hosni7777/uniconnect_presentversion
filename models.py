from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, func, Boolean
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


# EXPERIENCE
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