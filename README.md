# SudoFront

4×4 战斗场地的 Three.js 部署演练。选择军团或英雄后点击格子；放置校验会检查格子占用，以及行、列和 2×2 宫内的职业重复（敌我统一计算）。

## 直接打开

双击 [battlefield.html](./battlefield.html) 即可打开战斗场地，无需安装依赖或启动服务器。
这是由项目源码生成的独立文件；修改源码后，需要重新生成：

```powershell
npm install
npm run build:standalone
```

## 开发

- `npm install`
- `npm run dev`
- `npm test`
- `npm run typecheck`

军团和英雄的 Three.js 程序化模型分别保存在 [src/three/models/](./src/three/models/) 下。