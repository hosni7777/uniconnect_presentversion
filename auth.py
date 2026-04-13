from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt
from jwt import PyJWTError
from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from passlib.context import CryptContext
from sqlalchemy.orm import Session

import models
from database import get_db
from exceptions import raise_unauthorized_exception
from schemas import TokenData  # your Pydantic schema for token payload
from dotenv import load_dotenv
import os

load_dotenv()

SECRET_KEY = os.getenv("SECRET_KEY")
ALGORITHM = os.getenv("ALGORITHM")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES"))


# OAuth2 scheme for FastAPI dependencies
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")

# Password hashing context
bcrypt_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


# password functions
def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt_context.verify(plain_password, hashed_password)

def get_password_hash(password: str) -> str:
    return bcrypt_context.hash(password)


# jwt token
def create_access_token(user_id: int, username: str, role: str, expires_delta: Optional[timedelta] = None) -> str:
    """
    Generate a JWT token with user_id, username, and role.
    """
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES))
    payload = {"sub": username, "user_id": user_id, "role": role, "exp": expire}
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
                # el payload houe el id ,username ,wl role as token data, w el exp houe l expiry time

#get currenr user which retyrn user model from d form
async def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> models.User:
    """
    Decode JWT and fetch User from DB using TokenData schema.
    Raises 401 if token invalid or user missing.
    """
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        token_data = TokenData(user_id=payload.get("user_id"), role=payload.get("role"))
        #get the data from the token ,the id and the role
        if not token_data.user_id:
            raise_unauthorized_exception("Invalid token: missing user_id")
    except PyJWTError:
        raise_unauthorized_exception("Token expired or invalid")

    user = db.query(models.User).filter(models.User.id == token_data.user_id).first()
    if user is None:
        raise_unauthorized_exception("User no longer exists")

    if not user.is_verified:
        raise_unauthorized_exception("Please verify your email before proceeding")

    return user  #return models.user object

