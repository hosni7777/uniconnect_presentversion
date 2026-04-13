from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from database import engine
from models import Base, User, Student, Company, Opportunity, Application, CV, Skill,Experience
from routes import auth, student, company, applications, opportunities, cv, skills, chat,admin,experience

from scalar_fastapi import get_scalar_api_reference
from sqladmin import Admin, ModelView
from sqladmin.authentication import AuthenticationBackend
from starlette.requests import Request
from dotenv import load_dotenv
import os

load_dotenv()

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Job / Internship Platform",
    description="A platform connecting students with companies",
    version="1.0.0"
)

# ---------------- STATIC FILES ----------------
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# ---------------- ROUTERS ----------------
app.include_router(auth.router)
app.include_router(student.router)
app.include_router(company.router)
app.include_router(applications.router)
app.include_router(opportunities.router)
app.include_router(cv.router)
app.include_router(skills.router)
app.include_router(chat.router)
app.include_router(admin.router)
app.include_router(experience.router)



# ---------------- ADMIN AUTHENTICATION ----------------
class AdminAuth(AuthenticationBackend):
    async def login(self, request: Request) -> bool:
        form = await request.form()
        username = form.get("username")
        password = form.get("password")

        if username == os.getenv("ADMIN_USERNAME") and password == os.getenv("ADMIN_PASSWORD"):
            request.session.update({"token": "admin"})
            return True
        return False

    async def logout(self, request: Request) -> bool:
        request.session.clear()
        return True

    async def authenticate(self, request: Request) -> bool:
        token = request.session.get("token")
        return token == "admin"


# ---------------- ADMIN PANEL ----------------
authentication_backend = AdminAuth(secret_key=os.getenv("ADMIN_SECRET_KEY"))
admin = Admin(app, engine, authentication_backend=authentication_backend)


class UserAdmin(ModelView, model=User):
    column_list = [User.id, User.username, User.email, User.role, User.is_verified, User.created_at]
    name = "User"
    name_plural = "Users"


class StudentAdmin(ModelView, model=Student):
    column_list = [Student.id, Student.full_name, Student.field_of_study, Student.graduation_year]
    name = "Student"
    name_plural = "Students"


class CompanyAdmin(ModelView, model=Company):
    column_list = [Company.id, Company.company_name, Company.field_of_work, Company.location]
    name = "Company"
    name_plural = "Companies"


class OpportunityAdmin(ModelView, model=Opportunity):
    column_list = [Opportunity.id, Opportunity.title, Opportunity.type, Opportunity.is_open, Opportunity.created_at]
    name = "Opportunity"
    name_plural = "Opportunities"


class ApplicationAdmin(ModelView, model=Application):
    column_list = [Application.id, Application.status, Application.applied_at]
    name = "Application"
    name_plural = "Applications"


class CVAdmin(ModelView, model=CV):
    column_list = [CV.id, CV.student_id, CV.file_path, CV.uploaded_at]
    name = "CV"
    name_plural = "CVs"


class SkillAdmin(ModelView, model=Skill):
    column_list = [Skill.id, Skill.student_id, Skill.name]
    name = "Skill"
    name_plural = "Skills"


admin.add_view(UserAdmin)
admin.add_view(StudentAdmin)
admin.add_view(CompanyAdmin)
admin.add_view(OpportunityAdmin)
admin.add_view(ApplicationAdmin)
admin.add_view(CVAdmin)
admin.add_view(SkillAdmin)


# ---------------- ROOT ----------------
@app.get("/")
def root():
    return {"message": "Welcome to the Job/Internship Platform API"}


# ---------------- SCALAR DOCS ----------------
@app.get("/scalar", include_in_schema=False)
async def scalar_html():
    return get_scalar_api_reference(
        openapi_url=app.openapi_url,
        title="Job/Internship Platform"
    )