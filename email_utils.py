from fastapi_mail import FastMail, MessageSchema, ConnectionConfig
from pydantic import EmailStr
from dotenv import load_dotenv
import os

load_dotenv()

# ================= EMAIL CONFIG =================
conf = ConnectionConfig(
    MAIL_USERNAME=os.getenv("MAIL_USERNAME"),
    MAIL_PASSWORD=os.getenv("MAIL_PASSWORD"),
    MAIL_FROM=os.getenv("MAIL_FROM"),
    MAIL_PORT=587,
    MAIL_SERVER="smtp.gmail.com",
    MAIL_STARTTLS=True,
    MAIL_SSL_TLS=False,
    USE_CREDENTIALS=True
)


# ================= SEND VERIFICATION EMAIL =================
async def send_verification_email(email: EmailStr, token: str):
    verification_link = f"http://127.0.0.1:8000/auth/verify-email?token={token}"

    message = MessageSchema(
        subject="Verify your email",
        recipients=[email],
        body=f"""
        <h3>Welcome!</h3>
        <p>Click the link below to verify your email:</p>
        <a href="{verification_link}">Verify Email</a>
        <p>This link expires in 30 minutes.</p>
        """,
        subtype="html"
    )

    fm = FastMail(conf)
    await fm.send_message(message)


# ================= SEND PASSWORD RESET EMAIL =================
async def send_password_reset_email(email: EmailStr, token: str):
    reset_link = f"http://127.0.0.1:8000/auth/reset-password?token={token}"

    message = MessageSchema(
        subject="Reset your password",
        recipients=[email],
        body=f"""
        <h3>Password Reset</h3>
        <p>Click the link below to reset your password:</p>
        <a href="{reset_link}">Reset Password</a>
        <p>This link expires in 30 minutes.</p>
        <p>If you did not request this, ignore this email.</p>
        """,
        subtype="html"
    )

    fm = FastMail(conf)
    await fm.send_message(message)