from typing import Optional
from sqlalchemy.orm import Session
from app.models.user import User
from app.schemas.auth import UserRegister, UserLogin, Token
from app.core.security import verify_password, get_password_hash, create_access_token

class AuthService:
    @staticmethod
    def register_user(db: Session, user_in: UserRegister) -> User:
        existing = db.query(User).filter(User.email == user_in.email).first()
        if existing:
            raise ValueError("An account with this email address already exists.")

        user = User(
            email=user_in.email,
            name=user_in.name,
            password_hash=get_password_hash(user_in.password),
            is_active=True
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def authenticate_user(db: Session, login_in: UserLogin) -> Optional[User]:
        user = db.query(User).filter(User.email == login_in.email).first()
        if not user:
            return None
        if not verify_password(login_in.password, user.password_hash):
            return None
        return user

    @staticmethod
    def create_user_token(user: User) -> Token:
        access_token = create_access_token(subject=user.id)
        return Token(
            access_token=access_token,
            token_type="bearer",
            user_id=user.id,
            name=user.name,
            email=user.email
        )
