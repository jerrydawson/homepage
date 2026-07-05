# 家服务汇总

一个简单美观高效的家服务汇总页面，支持服务的增删改查、搜索和分类管理。

## 功能特性

- ✨ 现代化的用户界面
- 🔍 实时搜索和过滤
- 📱 响应式设计
- 🏷️ 服务分类管理
- 🔗 服务健康检查
- 📷 自定义图标上传
- 🔐 基于 JWT 的认证
- 🐳 Docker 容器化部署

## 技术栈

- **后端**: FastAPI + SQLAlchemy + SQLite
- **前端**: React + TypeScript + Vite + Tailwind CSS
- **UI 组件**: shadcn/ui + Radix UI
- **部署**: Docker Compose + Caddy

## 快速开始

### 1. 环境准备

确保你已经安装了：
- Docker 和 Docker Compose
- Git

### 2. 克隆项目

```bash
git clone <repository-url>
cd home-services-dashboard
```

### 3. 配置环境变量

复制环境配置文件：
```bash
cp .env.example .env
```

编辑 `.env` 文件，设置你的配置：
```env
# 管理员用户名
ADMIN_USERNAME=admin

# 管理员密码（请修改默认密码）
ADMIN_PASSWORD=your-secure-password

# JWT 密钥（生产环境请使用随机生成的密钥）
SECRET_KEY=your-secret-key-here-change-this-in-production
```

### 4. 启动服务

```bash
docker-compose up -d
```

服务启动后，访问：
- 前端界面: http://localhost
- API 文档: http://localhost/api/docs

### 5. 默认登录信息

- 用户名: `admin`
- 密码: `admin123`（或你在 `.env` 中设置的密码）

## API 文档

启动服务后，访问 `/api/docs` 查看完整的 API 文档。

主要端点：
- `GET /api/services` - 获取服务列表
- `POST /api/services` - 创建服务
- `PUT /api/services/{id}` - 更新服务
- `DELETE /api/services/{id}` - 删除服务
- `GET /api/health/{id}` - 健康检查
- `POST /api/upload/icon` - 上传图标

## 开发模式

如果你想进行开发，可以分别启动前后端服务：

### 后端开发

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### 前端开发

```bash
cd frontend
npm install
npm run dev
```

## 项目结构

```
home-services-dashboard/
├── backend/                 # FastAPI 后端
│   ├── app/
│   │   ├── models/         # 数据模型
│   │   ├── routers/        # API 路由
│   │   ├── schemas/        # Pydantic 模型
│   │   ├── auth/          # 认证模块
│   │   └── database.py    # 数据库配置
│   ├── uploads/           # 图标上传目录
│   └── requirements.txt
├── frontend/               # React 前端
│   ├── src/
│   │   ├── components/    # React 组件
│   │   ├── lib/          # 工具函数和 API 客户端
│   │   └── pages/        # 页面组件
│   └── package.json
├── docker-compose.yml     # Docker 编排
├── caddy/               # Caddy 反向代理配置
└── README.md
```

## 安全建议

1. **更改默认密码**: 修改 `.env` 文件中的管理员密码
2. **使用强密钥**: 生成安全的 JWT 密钥
3. **HTTPS**: 生产环境建议配置 HTTPS
4. **网络安全**: 仅在内网开放或配置适当的防火墙规则
5. **定期更新**: 保持依赖包更新到最新版本

## 故障排除

### 服务无法启动

检查 Docker 日志：
```bash
docker-compose logs
```

### 前端无法访问后端 API

确保后端服务正常运行：
```bash
curl http://localhost:8000/health
```

### 数据库问题

删除数据库文件重新创建：
```bash
rm backend/services.db
docker-compose restart backend
```

## 贡献

欢迎提交 Issue 和 Pull Request！

## 许可证

MIT License
