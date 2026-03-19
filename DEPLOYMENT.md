# Laboratory QC Simulator - Docker Deployment Guide

## 目录

- [快速开始](#快速开始)
- [系统要求](#系统要求)
- [Docker 部署](#docker-部署)
- [Docker Compose 部署](#docker-compose-部署)
- [环境变量配置](#环境变量配置)
- [数据持久化](#数据持久化)
- [Nginx 反向代理配置](#nginx-反向代理配置)
- [常见问题](#常见问题)

---

## 快速开始

### 使用 Docker Compose (推荐)

```bash
# 克隆或进入项目目录
cd laboratory-qc-simulator

# 启动服务
docker-compose up -d

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down
```

### 使用 Docker CLI

```bash
# 构建镜像
docker build -t laboratory-qc-simulator .

# 运行容器
docker run -d \
  --name laboratory-qc-simulator \
  -p 3000:3000 \
  -e NODE_ENV=production \
  -v $(pwd)/data:/app/data \
  laboratory-qc-simulator
```

---

## 系统要求

- **Docker**: 20.10+ 版本
- **Docker Compose**: 2.0+ 版本
- **内存**: 至少 512MB (推荐 1GB+)
- **磁盘空间**: 至少 100MB
- **操作系统**: Linux, macOS, Windows 10/11

---

## Docker 部署

### 1. 构建镜像

```bash
# 从项目根目录构建
docker build -t laboratory-qc-simulator:latest .

# 或指定标签版本
docker build -t laboratory-qc-simulator:v1.0.0 .
```

### 2. 运行容器

```bash
docker run -d \
  --name laboratory-qc-simulator \
  -p 3000:3000 \
  -e NODE_ENV=production \
  -e PORT=3000 \
  -e DEBUG=false \
  -v /path/to/data:/app/data \
  --restart unless-stopped \
  laboratory-qc-simulator:latest
```

### 3. 验证部署

```bash
# 检查容器状态
docker ps

# 查看容器日志
docker logs laboratory-qc-simulator

# 测试健康检查接口
curl http://localhost:3000/api/health
```

预期响应：
```json
{
  "status": "healthy",
  "timestamp": "2026-03-19T...",
  "service": "Laboratory QC Simulator"
}
```

---

## Docker Compose 部署

### 1. 准备配置文件

复制 `.env.example` 到 `.env` 并填写必要的配置：

```bash
cp .env.example .env
```

### 2. 启动服务

```bash
# 后台启动
docker-compose up -d

# 前台启动（查看日志）
docker-compose up

# 停止服务
docker-compose down

# 停止并删除数据卷（危险！）
docker-compose down -v
```

### 3. 常用命令

```bash
# 查看服务状态
docker-compose ps

# 查看日志
docker-compose logs -f

# 重启服务
docker-compose restart

# 重新构建并启动
docker-compose up -d --build

# 执行一次性命令
docker-compose exec qc-simulator node --version
```

---

## 环境变量配置

### 服务器配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `PORT` | 3000 | HTTP 服务器端口 |
| `NODE_ENV` | development | 运行环境: development / production |
| `DEBUG` | false | 是否启用详细日志 |

### LLM API 配置 (可选)

| 变量名 | 说明 |
|--------|------|
| `LLM_API_KEY` | Claude API 或 OpenAI API 密钥 |
| `LLM_BASE_URL` | API 端点 URL |
| `LLM_MODEL` | 模型名称 |

### Docker 镜像配置

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `NODE_ENV` | production | 生产环境推荐设置为 production |
| `PORT` | 3000 | 必须与端口映射一致 |

### 示例 .env 文件

```bash
# ==================== 服务器配置 ====================
PORT=3000
NODE_ENV=production
DEBUG=false

# ==================== LLM API Configuration ====================
LLM_API_KEY=your_api_key_here
LLM_BASE_URL=https://api.anthropic.com/v1
LLM_MODEL=claude-3-5-sonnet

# ==================== Docker/Compose 配置 ====================
# 请不要在 .env 中设置以下变量，直接在 docker-compose.yml 中配置
# docker-compose.yml 中的 environment 部分会覆盖 .env
```

---

## 数据持久化

### 数据目录结构

```
data/
├── config.json      # 用户配置
├── .cache/          # 缓存文件
└── .qc-simulator/   # 应用数据
```

### 挂载数据卷

#### Docker CLI

```bash
docker run -d \
  --name laboratory-qc-simulator \
  -p 3000:3000 \
  -v /host/path/data:/app/data \
  laboratory-qc-simulator
```

#### Docker Compose

```yaml
services:
  qc-simulator:
    volumes:
      - ./data:/app/data:rw
```

### 备份和恢复

```bash
# 备份数据
docker run --rm \
  -v laboratory-qc-simulator_data:/data \
  -v $(pwd):/backup \
  alpine tar czf /backup/qc-simulator-data-backup.tar.gz /data

# 恢复数据
docker run --rm \
  -v laboratory-qc-simulator_data:/data \
  -v $(pwd):/backup \
  alpine tar xzf /backup/qc-simulator-data-backup.tar.gz -C /
```

---

## Nginx 反向代理配置

### 基础配置 (nginx.conf)

```nginx
upstream qc_backend {
    server qc-simulator:3000;
}

server {
    listen 80;
    server_name your-domain.com;

    # HTTP 重定向到 HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    # SSL 配置
    ssl_certificate /etc/ssl/certs/domain.crt;
    ssl_certificate_key /etc/ssl/private/domain.key;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256;
    ssl_prefer_server_ciphers off;

    # 上传大小限制
    client_max_body_size 50M;

    location / {
        proxy_pass http://qc_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # 健康检查端点
    location /health {
        proxy_pass http://qc_backend/api/health;
        access_log off;
    }
}
```

### Docker Compose 集成

取消 `docker-compose.yml` 中 nginx 服务的注释，并创建 `nginx.conf`：

```bash
cp nginx.conf.example nginx.conf
# 编辑 nginx.conf 填写你的域名
```

---

## 常见问题

### 1. 容器无法启动

**问题**: `Error: listen EACCES port 3000`

**解决方案**: 检查端口是否被占用

```bash
# 查看端口占用
netstat -tulpn | grep 3000

# 或使用 lsof
lsof -i :3000
```

### 2. 权限问题

**问题**: `EACCES: permission denied, open '/app/data/config.json'`

**解决方案**:

```bash
# 确保数据目录权限正确
mkdir -p ./data
chmod 755 ./data
chown -R 1001:1001 ./data
```

### 3. 端口冲突

**问题**: `port 3000 is already allocated`

**解决方案**: 修改端口映射

```yaml
# docker-compose.yml
ports:
  - "3001:3000"  # 将主机端口改为 3001
```

### 4. 环境变量不生效

**解决方案**: 确保环境变量在正确位置设置

```yaml
services:
  qc-simulator:
    environment:
      - PORT=3000
      - NODE_ENV=production
```

### 5. LLM 功能无法使用

**问题**: API 调用失败或超时

**解决方案**:

1. 检查网络连接
2. 验证 API Key 是否有效
3. 检查防火墙设置
4. 尝试使用代理

```yaml
services:
  qc-simulator:
    environment:
      - HTTP_PROXY=http://proxy:8080
      - HTTPS_PROXY=http://proxy:8080
```

### 6. 数据丢失

**解决方案**: 使用数据卷而不是绑定挂载

```yaml
volumes:
  - qc-data:/app/data

# 在文件末尾添加
volumes:
  qc-data:
```

### 7. 构建失败 - 依赖安装超时

**解决方案**: 使用国内镜像源

```dockerfile
# Dockerfile 前添加
RUN npm config set registry https://registry.npmmirror.com
```

---

## 监控和日志

### 查看容器日志

```bash
# 实时查看日志
docker-compose logs -f qc-simulator

# 查看最近 100 行
docker-compose logs --tail=100 qc-simulator

# 导出日志
docker-compose logs qc-simulator > qc-simulator.log
```

### 使用 Docker Stats

```bash
# 查看资源使用情况
docker stats laboratory-qc-simulator

# 或使用 docker-compose
docker-compose stats
```

### 集成日志驱动

```yaml
services:
  qc-simulator:
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
```

---

## 安全最佳实践

### 1. 使用非 root 用户

镜像已配置 `nodejs` 非 root 用户运行应用。

### 2. 限制容器权限

```yaml
services:
  qc-simulator:
    security_opt:
      - no-new-privileges:true
    read_only: true
    tmpfs:
      - /tmp:size=64M
```

### 3. 定期更新镜像

```bash
# 拉取最新镜像
docker pull laboratory-qc-simulator:latest

# 重启服务
docker-compose up -d --build
```

### 4. 使用 HTTPS

参考 Nginx 反向代理配置部分，启用 HTTPS。

### 5. 限制环境变量

不要在 Dockerfile 中硬编码敏感信息。

---

## 故障排除清单

- [ ] 检查 Docker 服务是否运行
- [ ] 确认端口未被占用
- [ ] 验证数据目录权限
- [ ] 检查环境变量配置
- [ ] 查看容器日志
- [ ] 验证网络连接
- [ ] 检查磁盘空间

---

## 更新和升级

### 更新到新版本

```bash
# 拉取新镜像
docker pull laboratory-qc-simulator:latest

# 停止旧容器
docker-compose down

# 启动新容器
docker-compose up -d
```

### 迁移数据

数据会自动保留在数据卷中，更新时无需迁移。

---

## 技术支持

- GitHub Issues: [https://github.com/your-org/laboratory-qc-simulator/issues](https://github.com/your-org/laboratory-qc-simulator/issues)
- 文档: [https://github.com/your-org/laboratory-qc-simulator/wiki](https://github.com/your-org/laboratory-qc-simulator/wiki)

---

## 许可证

MIT License - 参见 [LICENSE](../LICENSE) 文件
