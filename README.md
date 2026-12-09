# SudoFront

4×4 战斗场地的 Three.js 部署演练，采用近大远小的透视视角。顶部职业框用于选择并放置敌方单位，底部职业框用于放置我方单位；悬浮格子会高亮对应的行、列、宫，悬浮单位可查看只读信息，点击单位可在右侧抽屉查看 3D 头像、职业、阵营并修改战斗力。点击空格可取消选中，也可一键清空战场。点击“结算”按区域战力与威胁规则结算，并处理连锁；左侧记录结算日志。按住鼠标水平拖动可旋转视角，鼠标滚轮可在 15° 到 75° 之间调整俯仰角；放置校验会检查格子占用，以及行、列和 2×2 宫内的职业重复（敌我统一计算）。战场获得焦点时也可用方向键选格、回车放置。

## 直接打开

[index.html](./index.html) 是游戏入口，当前为空白。双击 [battletest.html](./battletest.html) 可打开现有战斗场地，无需安装依赖、联网或启动服务器。保持项目目录中的文件相对位置不变。

战场上的结算日志默认收起，可点击左上角的“结算日志”展开或收起左侧抽屉；日志仅显示最近一次结算及其连锁结果。点击“职业建模”进入模型展示页，选择职业并拖动或使用方向键旋转视角。

各模型使用 `THREE.Bone` 构建骨架，提供 `hips`、`torso`、`head`、左右 `arm`、`elbow`、`hand`、`leg`、`knee` 和 `foot` 命名骨骼（例如 `left-arm`），可通过 `getObjectByName` 获取骨骼并设置其 `rotation`；装备随对应手部移动。模型由附着在骨骼上的独立刚性部件组成，不使用蒙皮变形；默认保持静止。结算时，获胜区域先高亮，同轮敌人同时倒下退场，再依次播放连锁轮次。
## 项目结构

- [src/domain/board.js](./src/domain/board.js)：棋盘与放置规则。
- [src/content/units.js](./src/content/units.js)：职业和演练单位。
- [src/three/battlefield.js](./src/three/battlefield.js)：战场渲染。
- [src/three/models/](./src/three/models/)：各职业和英雄的独立模型。
- [src/ui/interactions.js](./src/ui/interactions.js)：界面和操作。
- [vendor/three.js](./vendor/three.js)：本地 Three.js r180，许可见 [THREE-LICENSE.txt](./vendor/THREE-LICENSE.txt)。

可直接修改以上文件，保存后刷新浏览器即可。`battletest.html` 和 `models.html` 按依赖顺序加载脚本。

## 规则测试

安装 Node.js 后，可以在项目目录运行 `node --test tests/placement.test.cjs`；运行游戏本身不需要 Node.js。

当前为放置演练，尚未实现回合、战斗结算和胜负流程。