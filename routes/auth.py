from typing import Annotated
from fastapi import APIRouter, Depends, BackgroundTasks, Request
from fastapi.responses import RedirectResponse
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from datetime import timedelta, datetime
import os

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")

import jwt
from jwt import PyJWTError

import schemas
import auth
from schemas import ChangePasswordRequest, ResetPasswordRequest, ForgotPasswordRequest
from database import get_db
import exceptions
from models import User
from email_utils import send_verification_email, send_password_reset_email
from limiter import limiter

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)

db_dependency = Annotated[Session, Depends(get_db)]


# HELPER: EMAIL TOKEN
def create_email_token(email: str) -> str:
    expire = datetime.utcnow() + timedelta(minutes=30)
    payload = {"sub": email, "exp": expire}
    return jwt.encode(payload, auth.SECRET_KEY, algorithm=auth.ALGORITHM)

def decode_email_token(token: str) -> str:
    try:
        payload = jwt.decode(token, auth.SECRET_KEY, algorithms=[auth.ALGORITHM])
        return payload.get("sub")
    except PyJWTError:
        exceptions.raise_unauthorized_exception("Invalid or expired token")


# LOGIN
@router.post("/login", response_model=schemas.Token)
@limiter.limit("10/minute")
def login(
    request: Request,
    form_data: Annotated[OAuth2PasswordRequestForm, Depends()],
    db: db_dependency
):
    """
    Login endpoint.
    Flow:
    1. Fetch user from DB
    2. Verify submitted password
    3. Create JWT access token
    4. Return token
    """
    user = db.query(User).filter(User.username == form_data.username).first()
                            #compare passwords
    if not user or not auth.verify_password(form_data.password, user.password_hash):
        exceptions.raise_unauthorized_exception("Incorrect username or password")
                      #creating a token after checking the password is valid
    access_token = auth.create_access_token(
        user_id=user.id,
        username=user.username,
        role=user.role,
        expires_delta=timedelta(minutes=auth.ACCESS_TOKEN_EXPIRE_MINUTES)
    )

    return {"access_token": access_token, "token_type": "bearer"}
             #returns a token

# SIGNUP
@router.post("/signup", response_model=schemas.Token)
@limiter.limit("5/minute")
def signup(
    request: Request,
    user_data: schemas.UserCreate,
    background_tasks: BackgroundTasks,
    db: db_dependency
):
    """
    Register a new user (student or company) and return JWT token immediately.
    Steps:
    1. Check if username/email exists
    2. Hash password
    3. Create user in DB
    4. Send verification email in background
    5. Return JWT token
    """
    if db.query(User).filter(
        (User.username == user_data.username) |
        (User.email == user_data.email)
    ).first():
        exceptions.raise_conflict_exception("Username or email already exists")

    new_user = User(
        username=user_data.username,
        email=user_data.email,
        password_hash=auth.get_password_hash(user_data.password),
        role=user_data.role,
        is_verified=False
    )
    db.add(new_user)#creating a new user and inserting it in the db
    db.commit()       # then commit to save
    db.refresh(new_user)

    # Send verification email in background
    token = create_email_token(new_user.email)
    background_tasks.add_task(send_verification_email, new_user.email, token)

    access_token = auth.create_access_token(
        user_id=new_user.id,
        username=new_user.username,
        role=new_user.role,
        expires_delta=timedelta(minutes=auth.ACCESS_TOKEN_EXPIRE_MINUTES)
    )

    return {"access_token": access_token, "token_type": "bearer"}


# REFRESH TOKEN
@router.post("/refresh", response_model=schemas.Token)
def refresh_token(current_user: Annotated[User, Depends(auth.get_current_user)]):
    """
    Refresh JWT token for authenticated user.
    Returns a new token with updated expiration.
    """
    new_token = auth.create_access_token(
        user_id=current_user.id,
        username=current_user.username,
        role=current_user.role,
        expires_delta=timedelta(minutes=auth.ACCESS_TOKEN_EXPIRE_MINUTES)
    )    # creating a new token for the current user with the same data but updated expiry time

    return {"access_token": new_token, "token_type": "bearer"}


# VERIFY EMAIL
@router.get("/verify-email")
async def verify_email(token: str, db: db_dependency):
    """
    Verify user email using token sent to their email, then redirect to login.
    """
    try:
        email = decode_email_token(token)
    except Exception:
        return RedirectResponse(f"{FRONTEND_URL}/login?verified=error")

    user = db.query(User).filter(User.email == email).first()
    if not user:
        return RedirectResponse(f"{FRONTEND_URL}/login?verified=error")

    if user.is_verified:
        return RedirectResponse(f"{FRONTEND_URL}/login?verified=already")

    user.is_verified = True
    db.commit()
    return RedirectResponse(f"{FRONTEND_URL}/login?verified=true")


# FORGOT PASSWORD
@router.post("/forgot-password")
@limiter.limit("3/minute")
async def forgot_password(
    request: Request,
    body: ForgotPasswordRequest,
    background_tasks: BackgroundTasks,
    db: db_dependency
):
    """Send password reset email."""
    user = db.query(User).filter(User.email == body.email).first()
    if not user:
        # Return success regardless to prevent email enumeration
        return {"message": "If that email exists, a reset link has been sent"}

    token = create_email_token(user.email)
    background_tasks.add_task(send_password_reset_email, user.email, token)
    return {"message": "If that email exists, a reset link has been sent"}

# RESEND VERIFICATION EMAIL
@router.post("/resend-verification")
@limiter.limit("3/minute")
async def resend_verification_email(
    request: Request,
    background_tasks: BackgroundTasks,
    db: db_dependency,
    current_user: Annotated[User, Depends(auth.get_current_user)]
):
    """
    Resend verification email to the authenticated user.
    Only works if the user is not yet verified.
    """
    if current_user.is_verified:
        return {"message": "Email is already verified"}

    token = create_email_token(current_user.email)
    background_tasks.add_task(send_verification_email, current_user.email, token)

    return {"message": "Verification email resent successfully"}

# RESET PASSWORD
@router.post("/reset-password")
@limiter.limit("5/minute")
async def reset_password(
    request: Request,
    body: ResetPasswordRequest,
    db: db_dependency
):
    """Reset password using token from email."""
    email = decode_email_token(body.token)

    user = db.query(User).filter(User.email == email).first()
    if not user:
        exceptions.raise_not_found_exception("User not found")

    user.password_hash = auth.get_password_hash(body.new_password)
    db.commit()
    return {"message": "Password reset successfully"}


@router.get("/me", response_model=schemas.UserRead)
def read_current_user(current_user: Annotated[User, Depends(auth.get_current_user)]):
    """
    Get current authenticated user's info.
    """
    return current_user

# CHANGE PASSWORD
@router.post("/change-password")
@limiter.limit("5/minute")
async def change_password(
    request: Request,
    body: ChangePasswordRequest,
    db: db_dependency,
    current_user: Annotated[User, Depends(auth.get_current_user)]
):
    """Change password for the currently authenticated user."""
    if not auth.verify_password(body.current_password, current_user.password_hash):
        exceptions.raise_unauthorized_exception("Incorrect current password")

    current_user.password_hash = auth.get_password_hash(body.new_password)
    db.commit()
    return {"message": "Password changed successfully"}