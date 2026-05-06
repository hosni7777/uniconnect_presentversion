from fastapi_mail import FastMail, MessageSchema, ConnectionConfig
from pydantic import EmailStr
from dotenv import load_dotenv
import os

load_dotenv()

BACKEND_URL  = os.getenv("BACKEND_URL",  "http://127.0.0.1:8000")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")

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

_BASE = """
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;padding:40px 0;">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.07);">
        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#2563eb,#1d4ed8);padding:32px 40px;text-align:center;">
            <h1 style="color:#ffffff;margin:0;font-size:26px;font-weight:800;letter-spacing:-0.5px;">UniConnect</h1>
            <p style="color:#bfdbfe;margin:6px 0 0;font-size:14px;">Bridging talent and opportunity</p>
          </td>
        </tr>
        <!-- Body -->
        <tr><td style="padding:40px;">
          {body}
        </td></tr>
        <!-- Footer -->
        <tr>
          <td style="background:#f1f5f9;padding:20px 40px;text-align:center;border-top:1px solid #e2e8f0;">
            <p style="color:#94a3b8;font-size:12px;margin:0;">
              © 2025 UniConnect · If you didn't create an account, ignore this email.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>
"""


# ================= SEND VERIFICATION EMAIL =================
async def send_verification_email(email: EmailStr, token: str):
    verification_link = f"{BACKEND_URL}/auth/verify-email?token={token}"

    body = f"""
      <h2 style="color:#0f172a;font-size:22px;font-weight:800;margin:0 0 8px;">Verify your email address</h2>
      <p style="color:#64748b;font-size:15px;line-height:1.6;margin:0 0 28px;">
        Welcome to UniConnect! Click the button below to confirm your email and activate your account.
      </p>
      <div style="text-align:center;margin-bottom:28px;">
        <a href="{verification_link}"
           style="display:inline-block;padding:14px 36px;background:#2563eb;color:#ffffff;
                  border-radius:10px;text-decoration:none;font-weight:700;font-size:15px;
                  letter-spacing:0.2px;">
          Verify Email Address
        </a>
      </div>
      <p style="color:#94a3b8;font-size:13px;margin:0;">
        This link expires in <strong>30 minutes</strong>. If you did not create an account, you can safely ignore this email.
      </p>
    """

    message = MessageSchema(
        subject="Verify your email — UniConnect",
        recipients=[email],
        body=_BASE.format(body=body),
        subtype="html"
    )

    fm = FastMail(conf)
    await fm.send_message(message)


# ================= SEND PASSWORD RESET EMAIL =================
async def send_password_reset_email(email: EmailStr, token: str):
    reset_link = f"{FRONTEND_URL}/reset-password?token={token}"

    body = f"""
      <h2 style="color:#0f172a;font-size:22px;font-weight:800;margin:0 0 8px;">Reset your password</h2>
      <p style="color:#64748b;font-size:15px;line-height:1.6;margin:0 0 28px;">
        We received a request to reset your UniConnect password. Click the button below to choose a new one.
      </p>
      <div style="text-align:center;margin-bottom:28px;">
        <a href="{reset_link}"
           style="display:inline-block;padding:14px 36px;background:#2563eb;color:#ffffff;
                  border-radius:10px;text-decoration:none;font-weight:700;font-size:15px;">
          Reset Password
        </a>
      </div>
      <p style="color:#94a3b8;font-size:13px;margin:0;">
        This link expires in <strong>30 minutes</strong>. If you did not request this, you can safely ignore this email.
      </p>
    """

    message = MessageSchema(
        subject="Reset your password — UniConnect",
        recipients=[email],
        body=_BASE.format(body=body),
        subtype="html"
    )

    fm = FastMail(conf)
    await fm.send_message(message)
