# 知序个人知识库

以 Minimalism & Swiss Style 为视觉风格的 Markdown 知识库前端。阅读页提供目录和页内大纲，管理页提供目录创建、导入、写作、发布和历史恢复。

## 本地运行

使用 `.node-version` 指定的 Node.js 版本。

```sh
npm ci
npm run dev
```

在登录页点击「填入演示账号」，再点击「登录」。演示账号为 `demo`，密码为 `demo1234`。登录状态在当前标签页刷新后保留。示例文档和写作数据保存在浏览器 IndexedDB 中，同源标签页共享内容。搜索和阅读使用已发布版本。演示登录适用于前端验收，真实访问权限由后续接入的后端提供。

## 验证

```sh
npm run typecheck
npm run build
npm test
npx playwright install chromium
npm run test:e2e
```

已有 Chrome 时，可设置环境变量 `PLAYWRIGHT_CHANNEL=chrome` 运行浏览器测试。生产部署需要将应用路由回退到 `index.html`。

- [前端开发文档](docs/前端开发文档.md)
- [界面设计规范](design-system/zhixu/MASTER.md)
