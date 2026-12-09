---
name: threejs
description: 'Three.js 开发与排障的统一入口。创建、修改、调试或解释 Three.js 场景、相机、渲染、材质、模型、动画、交互、后期效果或 WebXR 时使用；按任务读取相关专题，不默认加载全部专题。'
user-invocable: true
---

# Three.js 统一入口

适用于明确使用 Three.js 的开发、维护、排障和技术解释。普通网页或其他 3D 引擎任务不因涉及图形而默认使用本入口。保留现有项目的框架、Three.js 版本和资源组织方式；新项目或技术路线不明确时先确认。

## 选择专题

根据实际任务选择一个或多个专题。执行相关工作前，读取下表对应的 `SKILL.md` 并遵循其适用流程；这些嵌套专题作为本入口的资料使用，不依赖环境将其发现为独立 skill。只按需读取专题引用的示例和资料，不一次加载全部专题；用户明确指定专题时同样遵循该专题。专题之间的指引按实际问题按需追加，不因交叉引用自动加载所有相关专题。

| 任务 | 专题 |
| --- | --- |
| 项目初始化、npm、构建工具、import map、模块解析 | [threejs-dev-setup](./threejs-dev-setup/SKILL.md) |
| 场景、背景、雾 | [threejs-scenes](./threejs-scenes/SKILL.md) |
| 透视、正交、立方体相机与投影 | [threejs-camera](./threejs-camera/SKILL.md) |
| 灯光、阴影、光照探针 | [threejs-lights](./threejs-lights/SKILL.md) |
| 渲染器、画布尺寸、色彩管理、渲染目标 | [threejs-renderers](./threejs-renderers/SKILL.md) |
| 材质、PBR、透明、经典 GLSL 着色器 | [threejs-materials](./threejs-materials/SKILL.md) |
| TSL、节点材质、节点式 WebGPU 管线 | [threejs-node-tsl](./threejs-node-tsl/SKILL.md) |
| 几何体、缓冲属性、形状和挤出 | [threejs-geometries](./threejs-geometries/SKILL.md) |
| 场景对象、层级、实例、射线拾取和图层 | [threejs-objects](./threejs-objects/SKILL.md) |
| 向量、矩阵、四元数、包围盒和空间计算 | [threejs-math](./threejs-math/SKILL.md) |
| 纹理、采样、色彩空间、PMREM | [threejs-textures](./threejs-textures/SKILL.md) |
| 模型及其他资源加载、解码和导出 | [threejs-loaders](./threejs-loaders/SKILL.md) |
| 关键帧、动画混合与骨骼动画播放 | [threejs-animation](./threejs-animation/SKILL.md) |
| 相机导航、轨道控制、拖拽和变换控件 | [threejs-controls](./threejs-controls/SKILL.md) |
| 位置音频、监听器、频谱分析 | [threejs-audio](./threejs-audio/SKILL.md) |
| 坐标轴、网格、相机和灯光等调试辅助对象 | [threejs-helpers](./threejs-helpers/SKILL.md) |
| EffectComposer、泛光和其他后期处理 | [threejs-postprocessing](./threejs-postprocessing/SKILL.md) |
| WebXR 会话、VR/AR、控制器和手部追踪 | [threejs-webxr](./threejs-webxr/SKILL.md) |

## 工作方式

1. 确认项目使用的 Three.js 版本、运行方式、任务范围和现有实现；涉及版本敏感 API 时对照相应版本的官方文档。
2. 选择直接相关的专题。例如：加载并播放 glTF 动画选择 loaders 与 animation；调整贴图色彩选择 textures，涉及输出时再选择 renderers。
3. 依据所选专题完成任务，与其他适用的项目维护、设计或实现 skill 配合；本入口不替代这些项目自身的约束和验收流程。
4. 按改动范围验证运行、资源加载及相关行为；不能验证时说明限制，不声称验证通过。
