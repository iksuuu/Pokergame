# 容器运行说明

在项目根目录执行以下命令测试 Docker 镜像。

```sh
docker build -t river-club .
docker run --rm -p 127.0.0.1:8080:8080 river-club
```

容器通过 PORT 环境变量监听端口，默认 8080。访问 /health 可检查服务。前端与 Socket.IO 共用同一端口，无需配置 Gemini 密钥。

如部署到 Cloud Run，请限制为单个实例并使用支持 WebSocket 的入口。实例重启或重新部署会清空所有房间。多人跨实例运行需要先实现共享房间状态与跨实例消息同步。
