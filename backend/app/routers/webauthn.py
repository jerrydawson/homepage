# Touch ID / 通行密钥（WebAuthn）登录
# 挑战值放在短时效的签名 JWT 里交给前端，验证时带回，后端无需保存会话状态。
from datetime import timedelta
import os

from fastapi import APIRouter, Depends, HTTPException
from jose import JWTError, jwt
from sqlalchemy.orm import Session
from webauthn import (
    generate_registration_options,
    verify_registration_response,
    generate_authentication_options,
    verify_authentication_response,
    options_to_json,
)
from webauthn.helpers import bytes_to_base64url, base64url_to_bytes
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    AuthenticatorAttachment,
    ResidentKeyRequirement,
    UserVerificationRequirement,
    PublicKeyCredentialDescriptor,
)

from ..database import get_db
from ..models.webauthn_credential import WebAuthnCredential
from ..auth.auth import SECRET_KEY, ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES, create_access_token
from ..auth.dependencies import get_current_user

router = APIRouter(prefix="/auth/webauthn")

RP_ID = os.getenv("WEBAUTHN_RP_ID", "home.jerrysoft.com")
RP_NAME = "家服务汇总"
ORIGIN = os.getenv("WEBAUTHN_ORIGIN", "https://home.jerrysoft.com")


def _make_state(challenge: bytes, purpose: str) -> str:
    return create_access_token(
        {"wa_challenge": bytes_to_base64url(challenge), "wa_purpose": purpose},
        expires_delta=timedelta(minutes=5),
    )


def _read_state(state: str, purpose: str) -> bytes:
    try:
        payload = jwt.decode(state, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=400, detail="Challenge expired")
    if payload.get("wa_purpose") != purpose:
        raise HTTPException(status_code=400, detail="Invalid challenge")
    return base64url_to_bytes(payload["wa_challenge"])


@router.post("/register/options")
async def register_options(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    username = current_user["username"]
    existing = db.query(WebAuthnCredential).filter(WebAuthnCredential.username == username).all()
    options = generate_registration_options(
        rp_id=RP_ID,
        rp_name=RP_NAME,
        user_name=username,
        user_id=username.encode(),
        authenticator_selection=AuthenticatorSelectionCriteria(
            authenticator_attachment=AuthenticatorAttachment.PLATFORM,
            resident_key=ResidentKeyRequirement.REQUIRED,
            user_verification=UserVerificationRequirement.REQUIRED,
        ),
        exclude_credentials=[
            PublicKeyCredentialDescriptor(id=base64url_to_bytes(c.credential_id)) for c in existing
        ],
    )
    return {"options": options_to_json(options), "state": _make_state(options.challenge, "register")}


@router.post("/register/verify")
async def register_verify(
    body: dict,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    challenge = _read_state(body.get("state", ""), "register")
    try:
        verified = verify_registration_response(
            credential=body.get("credential"),
            expected_challenge=challenge,
            expected_rp_id=RP_ID,
            expected_origin=ORIGIN,
            require_user_verification=True,
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Registration failed: {e}")

    db.add(WebAuthnCredential(
        credential_id=bytes_to_base64url(verified.credential_id),
        public_key=verified.credential_public_key,
        sign_count=verified.sign_count,
        username=current_user["username"],
    ))
    db.commit()
    return {"ok": True}


@router.post("/login/options")
async def login_options():
    # 不指定 allow_credentials，由设备列出已保存的通行密钥（可发现凭证）
    options = generate_authentication_options(
        rp_id=RP_ID,
        user_verification=UserVerificationRequirement.REQUIRED,
    )
    return {"options": options_to_json(options), "state": _make_state(options.challenge, "login")}


@router.post("/login/verify")
async def login_verify(body: dict, db: Session = Depends(get_db)):
    challenge = _read_state(body.get("state", ""), "login")
    credential = body.get("credential") or {}
    stored = db.query(WebAuthnCredential).filter(
        WebAuthnCredential.credential_id == credential.get("id")
    ).first()
    if not stored:
        raise HTTPException(status_code=400, detail="Unknown credential")

    try:
        verified = verify_authentication_response(
            credential=credential,
            expected_challenge=challenge,
            expected_rp_id=RP_ID,
            expected_origin=ORIGIN,
            credential_public_key=stored.public_key,
            credential_current_sign_count=stored.sign_count,
            require_user_verification=True,
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Authentication failed: {e}")

    stored.sign_count = verified.new_sign_count
    db.commit()

    access_token = create_access_token(
        data={"sub": stored.username},
        expires_delta=timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES),
    )
    return {"access_token": access_token, "token_type": "bearer"}
