from sqlalchemy import Column, Integer, String, LargeBinary, DateTime
from sqlalchemy.sql import func

from ..database import Base

class WebAuthnCredential(Base):
    __tablename__ = "webauthn_credentials"

    id = Column(Integer, primary_key=True, index=True)
    credential_id = Column(String(512), unique=True, nullable=False, index=True)  # base64url
    public_key = Column(LargeBinary, nullable=False)
    sign_count = Column(Integer, default=0)
    username = Column(String(100), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
