#!/bin/bash

# 家服务汇总应用部署脚本

echo "🏠 家服务汇总应用部署脚本"
echo "============================="

# 检查 Docker 是否安装
if ! command -v docker &> /dev/null; then
    echo "❌ Docker 未安装，请先安装 Docker"
    exit 1
fi

# 检查 Docker Compose 是否安装
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose 未安装，请先安装 Docker Compose"
    exit 1
fi

echo "✅ 环境检查通过"

# 创建必要的目录和文件
echo "📁 创建必要的目录和文件..."
mkdir -p backend/uploads
touch backend/services.db
chmod 666 backend/services.db

# 停止现有容器
echo "🛑 停止现有容器..."
docker-compose down --remove-orphans

# 构建镜像
echo "🔨 构建 Docker 镜像..."
docker-compose build

# 启动服务（不包括 Caddy，因为端口冲突）
echo "🚀 启动后端和前端服务..."
docker-compose up -d backend frontend

echo "✅ 部署完成！"
echo ""
echo "🌐 服务地址："
echo "  - 前端界面: http://localhost:3001"
echo "  - 后端 API: http://localhost:8001"
echo "  - API 文档: http://localhost:8001/docs"
echo ""
echo "🔐 默认登录信息："
echo "  - 用户名: admin"
echo "  - 密码: admin123"
echo ""
echo "📝 如需修改密码，请设置环境变量："
echo "  ADMIN_PASSWORD=your-secure-password"
echo ""
echo "🛑 停止服务："
echo "  docker-compose down"
