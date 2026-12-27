# River Club · Three.js 德州扑克

使用 Node.js 22 和支持 WebGL 2 的浏览器。无需 API 密钥。

```sh
npm ci
npm run build
npm start
```

打开 http://127.0.0.1:3001 即可和四名电脑玩家对局。点击「好友房」创建房间，复制链接给能访问同一台服务器的朋友。两人起开局，最多六人。回环地址仅本机可用。局域网测试可运行 `HOST=0.0.0.0 npm start`，用服务器的局域网地址访问，再复制邀请链接。

- 每人 2,000 虚拟筹码，盲注 10/20。输光后下一局自动补充。无支付或兑换。
- 房主开始每一局。刷新时在原标签页恢复座位，断线约 60 秒未恢复或主动离开会解散房间。房间只在内存中保存。
- `npm run dev` 启动 Vite，开发好友房时另开终端运行 `npm start`。
- `npm test` 运行规则测试。启动构建后的服务并安装 Chrome 后，执行 `node tests/browser.mjs` 测试双人房间。

## 代码结构

- `table.ts` 生成 Three.js 牌桌、桌布纹理和筹码。牌面和交互控件使用 HTML 与 CSS。
- `main.ts` 管理人机练习、操作界面和房间连接。`art.ts` 包含头像与牌面。
- `services/gameEngine.ts` 处理下注、边池和玩家可见数据。`services/pokerLogic.ts` 复用原有牌型计算。
- `server/index.ts` 由 Socket.IO 服务端处理好友房操作。仅适合熟人娱乐，未提供账号认证或持久化存储。
