from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Request, Response
from sqlalchemy.orm import Session
from sqlalchemy import or_
from typing import List, Optional
import httpx
import aiofiles
from pathlib import Path
import uuid

from ..database import get_db
from ..models.service import Service
from ..schemas.service import ServiceCreate, ServiceUpdate, Service as ServiceSchema
from ..auth.dependencies import get_current_user

router = APIRouter()

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

@router.get("/services", response_model=List[ServiceSchema])
async def get_services(
    skip: int = 0,
    limit: int = 100,
    q: Optional[str] = Query(None, description="搜索关键词"),
    group: Optional[str] = Query(None, description="按分类分组"),
    db: Session = Depends(get_db)
):
    query = db.query(Service)

    # 搜索功能
    if q:
        query = query.filter(
            or_(
                Service.name.ilike(f"%{q}%"),
                Service.description.ilike(f"%{q}%"),
                Service.category.ilike(f"%{q}%")
            )
        )

    # 分组功能（如果指定了分组，返回分组信息）
    if group == "category":
        # 这里可以返回分组聚合数据
        from sqlalchemy import func
        result = db.query(Service.category, func.count(Service.id)).group_by(Service.category).all()
        return {"grouped": [{"category": cat, "count": count} for cat, count in result]}

    services = query.filter(Service.is_active == True).offset(skip).limit(limit).all()
    return services

@router.get("/services/{service_id}", response_model=ServiceSchema)
async def get_service(service_id: int, db: Session = Depends(get_db)):
    service = db.query(Service).filter(Service.id == service_id).first()
    if service is None:
        raise HTTPException(status_code=404, detail="Service not found")
    return service

@router.post("/services", response_model=ServiceSchema)
async def create_service(
    service: ServiceCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    db_service = Service(**service.dict())
    db.add(db_service)
    db.commit()
    db.refresh(db_service)
    return db_service

@router.put("/services/{service_id}", response_model=ServiceSchema)
async def update_service(
    service_id: int,
    service: ServiceUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    db_service = db.query(Service).filter(Service.id == service_id).first()
    if db_service is None:
        raise HTTPException(status_code=404, detail="Service not found")

    update_data = service.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_service, key, value)

    db.commit()
    db.refresh(db_service)
    return db_service

@router.delete("/services/{service_id}")
async def delete_service(
    service_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    db_service = db.query(Service).filter(Service.id == service_id).first()
    if db_service is None:
        raise HTTPException(status_code=404, detail="Service not found")

    db.delete(db_service)
    db.commit()
    return {"message": "Service deleted successfully"}

@router.get("/health/{service_id}")
async def check_service_health(service_id: int, db: Session = Depends(get_db)):
    service = db.query(Service).filter(Service.id == service_id).first()
    if service is None or not service.health_check_url:
        raise HTTPException(status_code=404, detail="Service not found or no health check URL")

    try:
        # 局域网服务多为自签证书（如 Portainer），健康检查不校验证书
        async with httpx.AsyncClient(timeout=5.0, verify=False) as client:
            response = await client.get(str(service.health_check_url))
            is_healthy = response.status_code < 400
            return {
                "service_id": service_id,
                "healthy": is_healthy,
                "status_code": response.status_code,
                "response_time": response.elapsed.total_seconds()
            }
    except Exception as e:
        return {
            "service_id": service_id,
            "healthy": False,
            "error": str(e)
        }

@router.post("/upload/icon")
async def upload_icon(file: UploadFile = File(...), current_user: dict = Depends(get_current_user)):
    if not file.filename.lower().endswith(('.png', '.jpg', '.jpeg', '.svg', '.ico')):
        raise HTTPException(status_code=400, detail="Unsupported file type")

    # 生成唯一文件名
    file_extension = Path(file.filename).suffix
    unique_filename = f"{uuid.uuid4()}{file_extension}"
    file_path = UPLOAD_DIR / unique_filename

    try:
        content = await file.read()
        async with aiofiles.open(file_path, 'wb') as buffer:
            await buffer.write(content)
        return {"icon_url": f"/uploads/{unique_filename}"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")

@router.post("/auth/login")
async def login(credentials: dict):
    from ..auth.auth import authenticate_user, create_access_token, ACCESS_TOKEN_EXPIRE_MINUTES
    from datetime import timedelta

    username = credentials.get("username")
    password = credentials.get("password")

    user = authenticate_user(username, password)
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Incorrect username or password"
        )

    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user["username"]}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}


# ---- 门户统一登录 -------------------------------------------------------------
# 前端拿到 token 后调用 /auth/session，把 token 写入同域 HttpOnly Cookie；
# Caddy 对 /childcare/ 等子应用用 forward_auth 调 /auth/verify 校验该 Cookie。
PORTAL_COOKIE = "portal_token"


@router.post("/auth/session")
async def create_session(request: Request, response: Response, current_user: dict = Depends(get_current_user)):
    from ..auth.auth import ACCESS_TOKEN_EXPIRE_MINUTES

    token = request.headers["authorization"].split(" ", 1)[1]
    response.set_cookie(
        PORTAL_COOKIE, token, max_age=ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        httponly=True, secure=True, samesite="lax", path="/",
    )
    return {"ok": True}


@router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie(PORTAL_COOKIE, path="/")
    return {"ok": True}


@router.get("/auth/verify")
async def verify_session(request: Request):
    from ..auth.auth import verify_token

    user = verify_token(request.cookies.get(PORTAL_COOKIE, ""))
    if not user:
        raise HTTPException(status_code=401, detail="Not logged in")
    return Response(status_code=200, headers={"X-Portal-User": user["username"]})
