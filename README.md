# SudoFront

4×4 战斗场地的 Three.js 部署演练，采用近大远小的透视视角。默认敌方布局由 8 个预设单位组成，其中英雄威胁最高；在初始 5 张军团牌和唯一英雄均以基础战力 2 计算时，该布局存在唯一的最少两单位解。每格为 5×5，棋盘总尺寸为 20×20。棋盘格子不再以实体模型显示，悬浮时高亮对应的行、列、宫；键盘选格、可放置位置及结算高亮提示仍然保留。顶部职业框用于选择并放置敌方单位，底部职业框用于放置我方单位；悬浮单位可查看只读信息，点击单位可在右侧抽屉查看 3D 头像、职业、阵营并修改战斗力或删除单位；点击页面其他位置或抽屉内的“关闭”可关闭单位详情。点击空格可取消选中，也可一键清空战场。点击“结算”按区域战力与威胁规则结算，并处理连锁；每个我方单位从同一被克制敌人处只获得一次加成，不同敌人的加成可累计。每轮按去重后的消灭敌人数提升全体我方士气，并从下一轮起放大战力；敌人倒下时所有我方单位同步显示 `+N` 和当前士气，士气大于 1 时会在战力角标旁以火焰轮廓显示纯数字倍率；左侧记录结算日志。按住鼠标水平拖动可旋转视角；Mac 触控板双指左右滑动可水平旋转，双指上下滑动或鼠标滚轮可在 15° 到 75° 之间调整俯仰角；放置校验会检查格子占用，以及行、列和 2×2 宫内的职业重复（敌我统一计算）。战场获得焦点时也可用方向键选格、回车放置。

## 直接打开

[index.html](./index.html) 是游戏入口，展示当前浏览器保存的游戏布局；点击布局会打开 [gametest.html](./gametest.html) 进行测试。每个布局可通过“编辑卡牌”设置卡牌数量，并分别配置职业和战斗力；旧布局默认使用战士、刺客、法师、特殊和英雄各一张、战力均为 2。测试页不能直接添加或删除敌方单位，也不能修改单位数值，我方只能通过手牌部署；卡牌在底部重叠成扇形，选中卡牌会抬起并显示可放置位置。页面提供后撤和结算日志，后撤可恢复棋盘、手牌、士气及日志。双击 [battletest.html](./battletest.html) 仍可打开完整战场编辑页，无需安装依赖、联网或启动服务器。保持项目目录中的文件相对位置不变。

开发时直接修改 JS、CSS 或 [模型代码](./src/three/models/)，保存后刷新 [battletest.html](./battletest.html) 或 [models.html](./models.html) 即可，**不需要 Node.js、开发服务器或打包**。所有单位都由本地 Three.js 代码生成，不再加载 GLB；[resource/](./resource/) 中的模型素材保留，但不参与游戏运行或打包。

战场上的结算日志默认收起，可点击左上角的“结算日志”展开或收起左侧抽屉；日志仅显示最近一次结算及其连锁结果。

点击“后撤”逐步撤销放置、数值修改、删除、清空、加载布局和结算，恢复当时的战场、士气和结算日志；可连续后撤到本次页面打开后的最早状态。刷新页面后历史不保留。

点击“保存布局”输入名称，将双方单位的位置、职业、阵营、数值和当前士气保存在浏览器的 localStorage 中；输入同名布局时可确认后更新原布局。点击“加载布局”选择已保存的布局，加载会替换当前战场并恢复士气，也可以复制选中布局的格式化 JSON，或确认删除选中的布局。删除会从本地存储中移除该布局，不能通过“后撤”恢复。保存数据仅存在于当前浏览器的本地存储，清除浏览器数据可能将其删除。

战士、刺客、法师、特殊和英雄使用 `THREE.Bone` 构建骨架，提供 `hips`、`torso`、`head`、左右 `arm`、`elbow`、`hand`、`leg`、`knee` 和 `foot` 命名骨骼（例如 `left-arm`）；装备随对应手部移动，由独立刚性部件组成。

特殊职业恢复为 [special.js](./src/three/models/special.js) 中的程序化模型，保留前倾的粗壮上身、双角和手持装备。`createUnitModel('special')` 可直接同步调用，战场、头像和展示页各自创建独立模型。

所有模型默认保持静止。结算时，获胜区域先高亮，同轮敌人同时倒下退场，再依次播放连锁轮次。

地面使用旋转到 XZ 平面的 `PlaneGeometry` 创建，顶点在 X、Z 方向均以 1 为间隔采样；中心 20×20 棋盘随机起伏幅度不超过 0.2，向外围平滑过渡至不超过 1。外围基础高度从棋盘边缘平缓上升，在地形外缘（距中心 120）达到 20。随机种子固定为 1，刷新后地形不变，并重新计算顶点法线。四个 2×2 宫分别铺满约 1 单位高的低面小草，草丛位置、朝向、高度、缝隙宽度和外缘曲线使用固定种子随机分布，宫间缝隙以 0.5 单位为基准，每宫四角均采用圆滑随机轮廓。单位按模型顶点采样地形并竖直贴地；可放置格显示对应职业和阵营的半透明单位模型，高亮抬升到小草顶部，并随地形起伏。现有树木、岩石和山体装饰随战场等比例放大。

## 模型编辑

[职业建模页](./models.html) 采用左侧结构树、中央模型视口、右侧属性栏的布局；左上角的下拉菜单用于选择职业，其余编辑、添加与导出操作集中在页面底部中央。加载或切换职业时，按模型包围盒最低点调整根节点的 Y 坐标，使默认脚底贴合 `Y=0` 网格，骨骼和部件的局部坐标保持不变；视角对准贴地后的模型包围盒中心。此后自由编辑，不持续吸附地面；导出保留根节点的贴地偏移及后续修改，不改动原始职业模型文件。

视口以 **Y 轴为纵向**，**XZ 为水平面**，`Y=0` 处绘制 20×20、间距 0.5 的建模辅助网格，中心轴线加深。网格仅辅助观察，不出现在结构树中，也不参与选择或导出。“进入编辑模式 / 退出编辑模式”控制 TransformControls，“移动 / 旋转 / 缩放”用于切换手柄。Mac 触摸板在视口内双指左右滑动可水平旋转视角，上下滑动可调整俯仰，编辑和非编辑模式均可使用，不改变所选节点的变换。实际拖动手柄期间暂停双指旋转，避免干扰变换。编辑期间暂停原有单指/鼠标视角拖动和方向键，退出后恢复。

左侧节点树展示整个可编辑场景，包括职业模型、新增几何体、环境光、平行光及其目标。可展开或收起分组，选择任意骨骼、分组、网格或灯光；也可直接单击视口中的可见网格来选择。手柄优先于对象选择，拖动视角或手柄不会误选其他对象。进入编辑模式后，坐标轴只操作所选节点，可分别调整位置、旋转和大小；骨骼和分组的变换会带动其子节点，其他分支不会跟着变化。

底部“删除元素”删除当前选中节点及其全部子节点，并自动选中父节点，编辑和非编辑模式均可使用。场景根节点不可删除；仍被灯光引用的目标需先删除对应灯光。删除整个职业模型后，“导出模型 JS”禁用，但仍可添加几何体及导出剩余场景。删除立即生效，无撤销功能；删除用于游戏的骨骼可能导致骨骼动画无法播放，导出前请保留所需骨骼。

工具栏的“添加 Box / Sphere / Plane”将基础几何体加入场景并选中，默认使用标准材质。右侧属性检查器可实时编辑所选对象的名称、可见性、局部 position / rotation / scale（旋转输入单位为度），网格材质的基础颜色、金属度、粗糙度，以及灯光的颜色、强度。Gizmo 变换会同步回属性值；隐藏对象仍可通过节点树选中并恢复显示。材质数值限制为 0～1，灯光强度不能为负；无效数值会标红且不会写入场景。窄屏仍保留左右侧栏，栏内内容可滚动，底部操作自动换行。

[ModelEditor](./src/three/model-editor.js) 是独立类，复用调用方的场景、相机和渲染器，不管理游戏规则，也不销毁调用方的模型：

```js
const editor = new SudoFront.ModelEditor({ scene, camera, renderer });
editor.enterEditMode(model); // model must already belong to scene
editor.setMode('rotate'); // translate, rotate, scale
editor.exitEditMode();
editor.dispose(); // when the host no longer needs the editor
```

可选 `onChange` 回调用于接入项目的重绘或状态同步；未传入时直接调用 `renderer.render(scene, camera)`。主项目的职业建模页初始化完成后，可调用以下接口：

```js
SudoFront.enterModelEditMode('translate');
SudoFront.modelEditor.setMode('scale');
SudoFront.exitModelEditMode();
```

退出编辑保留所有节点的修改；切换职业会替换当前职业模型，但保留新增几何体和灯光修改，因此切换前需导出 JS 才能保存原职业的修改。编辑操作不自动写回源文件，也不编辑网格顶点；编辑器、节点树、属性面板和导出功能均包含在单文件 HTML 中。

点击“导出模型 JS”下载完整的当前职业模型（例如 `special.js`），包含其几何体、材质、骨骼层级和节点变换，不包含模型外的几何体和灯光。将下载文件替换到 [src/three/models/](./src/three/models/) 中的同名文件，刷新开发页面即可使用；分发的 [game.html](./game.html) 需要重新打包。此兼容导出使用本地 Three.js 内置的 `ObjectLoader`，不依赖 GLB、原有模型文件或服务器，每次创建的节点和渲染资源相互独立。倒下动画从修改后的骨骼姿势开始，不会在首帧重置位置；用于游戏的骨骼仍需保留原命名。

也可调用 `SudoFront.exportUnitModel(profession, model)` 获取完整 JS 字符串；`model` 必须是当前职业的完整根分组。

### 导出可运行的场景 JS 模块

点击“导出场景 JS 模块”下载 `edited-scene.js`，包含当前职业模型、新增几何体、灯光、灯光目标、层级和全部属性修改。导出的是显式创建 `THREE.BufferGeometry`、材质、骨骼、分组和灯光的普通 ES 模块，不使用 `ObjectLoader` 或外部资源。实际顶点、法线和索引数据直接写入代码，保留原模型已烘焙的几何变换。预览相机、背景、辅助网格、渲染器和 Gizmo 不导出。

在自己的 Three.js 项目中使用：

```js
import { createEditedScene } from './edited-scene.js';

const content = createEditedScene(THREE);
scene.add(content);
```

`THREE` 使用调用方已加载的 Three.js 命名空间；每次调用都会创建独立的场景分组和资源。编辑页面本身仍可直接双击打开，浏览器项目中的静态 `import` 需由调用方现有的模块环境加载。也可通过 `SudoFront.exportEditedScene(root)` 获取模块源码，`root` 是包含内容和灯光目标的可编辑根分组。不支持的对象、外部贴图或无效数值会明确报错，不生成不完整模块。

## 单文件离线打包

安装 Node.js 后，在项目目录执行（无需 npm 安装依赖）：

```sh
node scripts/build-game.cjs
```

以 [battletest.html](./battletest.html) 为源生成 [game.html](./game.html)，内嵌全部 JavaScript、CSS、Three.js、TransformControls 和程序化模型代码。只需复制这一个 HTML，双击即可离线游玩，不需要服务器或项目其他文件，不改变布局列表入口 [index.html](./index.html)。

[game.html](./game.html) 是分发快照，修改源码后只有需要更新这个单文件时才重新打包；开发使用 [battletest.html](./battletest.html)，无需打包。脚本不再读取 GLB 或生成模型数据脚本。可选输出路径：`node scripts/build-game.cjs /path/to/output.html`。

## 项目结构

- [src/domain/board.js](./src/domain/board.js)：棋盘与放置规则。
- [src/levels/generator.js](./src/levels/generator.js)：接受种子的地形随机函数。
- [src/content/units.js](./src/content/units.js)：职业和演练单位。
- [src/three/battlefield.js](./src/three/battlefield.js)：战场渲染。
- [src/three/models/](./src/three/models/)：各职业和英雄的独立模型。
- [src/ui/interactions.js](./src/ui/interactions.js)：界面和操作。
- [vendor/three.js](./vendor/three.js)：本地 Three.js r180，许可见 [THREE-LICENSE.txt](./vendor/THREE-LICENSE.txt)。
- [vendor/TransformControls.js](./vendor/TransformControls.js)：匹配 r180 的官方 TransformControls，使用本地 THREE，MIT 许可。
- [src/three/model-editor.js](./src/three/model-editor.js)：独立 ModelEditor 类。
- [src/three/object-inspector.js](./src/three/object-inspector.js)：所选对象的实时属性检查器。
- [src/three/scene-export.js](./src/three/scene-export.js)：生成接收调用方 THREE 的独立场景 ES 模块。
- [scripts/build-game.cjs](./scripts/build-game.cjs)：可选的单文件 HTML 打包脚本。

可直接修改以上文件，保存后刷新浏览器即可。`battletest.html` 和 `models.html` 按依赖顺序加载脚本。

## 规则测试

安装 Node.js 后，可以在项目目录运行 `node --test tests/placement.test.cjs`；运行游戏本身不需要 Node.js。

程序化模型、骨骼动画和打包测试：`node --test tests/models.test.cjs tests/build-game.test.cjs`。

地形平坦范围、外围起伏、法线和贴地高度测试：`node --test tests/terrain.test.cjs`。

模型编辑器生命周期、拖拽、取消操作和资源释放测试：`node --test tests/model-editor.test.cjs`。

场景模块导出、独立导入、几何体/材质/灯光/层级与变换保真测试：`node --test tests/scene-export.test.cjs`。

当前为放置演练，尚未实现回合、战斗结算和胜负流程。