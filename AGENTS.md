# SudoFront

4×4 数独约束战棋肉鸽。纯前端，无后端服务，可以直接双击 battletest.html 启动。

## 职责边界
- `src/domain/`：纯规则，不得引用 DOM、网络或浏览器 API。
- `src/levels/`：关卡生成与验证，纯函数，可在浏览器运行，不得引用 DOM。
- `src/ui/`：只负责渲染和事件，不得包含规则判定。
- 所有随机性只允许出现在 `src/levels/generator.js`，且必须接受随机种子参数。
- 页面不要展示任何没有描述输入的东西。

## 命令
- 开发：直接双击 `battletest.html`；职业模型展示用 `models.html`。修改 JS、CSS 后保存并刷新，无需 Node.js、服务器或打包。
- 测试：`node --test tests/placement.test.cjs`（运行游戏不需要 Node.js）。
