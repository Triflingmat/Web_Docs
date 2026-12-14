# 知序个人知识库

以 Minimalism & Swiss Style 为视觉风格的 Markdown 知识库。阅读页提供目录和页内大纲，管理页提供目录创建、导入、写作、发布和历史恢复。

## 本地运行

项目使用 npm 管理依赖，锁文件为 `package-lock.json`。使用 `.node-version` 指定的 Node.js 版本。先按后端开发文档启动知识库服务，再启动前端。

```sh
npm ci
npm run dev
```

Vite 默认将同源 `/api` 请求代理到 `http://localhost:8080`。可通过环境变量 `KB_API_TARGET` 指定其他后端地址。使用后端初始化的账号登录，文档数据由服务端管理。生产部署应在同一 HTTPS 域名下转发 `/api/`，并将前端页面路由回退到 `index.html`。

## 生产构建

```sh
npm ci
npm run build
```

构建产物输出到 `dist/`。

## 验证

```sh
npm run typecheck
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```

浏览器测试默认使用接口契约夹具。连接专用测试后端时，设置 `KB_E2E_LIVE=1`、`KB_E2E_USERNAME`、`KB_E2E_PASSWORD`，并通过 `KB_API_TARGET` 指定地址。实连测试会创建目录、草稿和发布版本。已有 Chrome 时，可设置 `PLAYWRIGHT_CHANNEL=chrome`。

- [后端开发文档](docs/后端开发文档.md)
- [文档编写统计接口](文档编写统计接口.md)
- [前端开发文档](docs/前端开发文档.md)
- [界面设计规范](design-system/zhixu/MASTER.md)
