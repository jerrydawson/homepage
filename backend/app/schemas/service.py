from pydantic import BaseModel, validator
from typing import Optional
from datetime import datetime

class ServiceBase(BaseModel):
    name: str
    description: Optional[str] = None
    url: str
    icon_url: Optional[str] = None
    category: str = "其他"
    is_active: bool = True
    health_check_url: Optional[str] = None

    @validator('url', 'health_check_url')
    def validate_url(cls, v):
        if v is not None and v != "":
            # 简单的 URL 格式验证
            if not (v.startswith('http://') or v.startswith('https://')):
                raise ValueError('URL must start with http:// or https://')
        return v

class ServiceCreate(ServiceBase):
    pass

class ServiceUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    url: Optional[str] = None
    icon_url: Optional[str] = None
    category: Optional[str] = None
    is_active: Optional[bool] = None
    health_check_url: Optional[str] = None

class Service(ServiceBase):
    id: int
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True
