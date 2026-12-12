from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pathlib import Path

from .database import create_tables
from .routers import services, webauthn

# 创建应用
app = FastAPI(title="Home Services Dashboard", version="1.0.0")

# CORS 配置
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # 生产环境应该设置具体域名
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 挂载静态文件目录
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# 注册路由
app.include_router(services.router, prefix="/api", tags=["services"])
app.include_router(webauthn.router, prefix="/api", tags=["webauthn"])

@app.get("/")
async def root():
    return {"message": "Home Services Dashboard API"}

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

# 启动时创建数据库表
@app.on_event("startup")
async def startup_event():
    create_tables()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
