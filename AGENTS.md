# SudoFront

4×4 数独约束战棋肉鸽。纯前端，无后端服务，可以直接通过index.html启动。

## 职责边界
- `src/domain/`：纯规则，不得引用 DOM、网络或浏览器 API。
- `src/levels/`：关卡生成与验证，纯函数，可在浏览器运行，不得引用 DOM。
- `src/ui/`：只负责渲染和事件，不得包含规则判定。
- 所有随机性只允许出现在 `src/levels/generator.ts`，且必须接受随机种子参数。

## 命令
- 开发：`npm run dev`
- 测试：`npm test`
- 类型检查：`npm run typecheck`
