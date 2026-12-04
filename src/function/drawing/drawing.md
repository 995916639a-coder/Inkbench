# 绘制

在画布上选择「画笔」（B）或「校正画笔」（S），从工具栏上方的色板点选颜色，用色板上方滑杆选择五档粗细。原有的 2.8 px 位于正中。校正画笔会拉直近似直线，将接近横向或纵向的笔迹对齐到轴，给其他笔迹轻微去抖并保留明显转折。按住 Shift 拖动可按 45° 的倍数画直线。

画布页面收集指针经过的画布坐标。校正模式在预览和提交时用同一规则处理坐标。完成后，画布对象模块保存轨迹、颜色和线宽。

选择「箭头标注」后，在工具栏上方选「向左弯」或「向右弯」，再从起点拖到终点。箭头和自由笔迹都可以通过「撤销最近一笔」移除。

| 文件 | 职责 |
| --- | --- |
| `index.ts` | 提供绘制能力的对外入口。 |
| `drawing.ts` | 处理单次绘制轨迹。 |
| `correctStroke.ts` | 根据屏幕上的笔迹长度与偏差判断对齐、拉直或去抖。 |
| `strokeColors.ts` | 定义色板、默认颜色和颜色校验。 |
| `strokeWidths.ts` | 定义粗细档位、默认线宽和线宽校验。 |
| `curves.ts` | 把曲线和标注箭头变成 SVG 路径。 |

| 操作 | 调用方 | 输入 | 输出 |
| --- | --- | --- | --- |
| `finishStroke(points)` | `CanvasView` | 一次绘制收集的画布坐标序列 | 至少含一个点的 `StrokePath`，空轨迹返回 `null` |
| `correctStroke(points, scale, lockAngle?)` | `useCanvasGestures` | 画布坐标序列、视口缩放和是否按住 Shift | 去抖、拉直或对齐后的 `StrokePath`，空轨迹返回 `null` |
| `strokeColors`、`defaultStrokeColor` | `CanvasToolbar`、`CanvasView`、`CanvasItemsLayer` | 颜色名称、色值和默认颜色键 | 渲染色板和新旧笔迹 |
| `isStrokeColor(value)` | `CanvasToolbar`、`createWorkspaceStore()` | 待校验的颜色键 | 是否为色板中的颜色 |
| `strokeWidths`、`defaultStrokeWidth` | `CanvasToolbar`、`CanvasView`、`CanvasItemsLayer` | 五档线宽与默认线宽，单位为画布像素 | 设置新笔迹线宽和渲染旧线条 |
| `isStrokeWidth(value)` | `createWorkspaceStore()` | 持久化的线宽 | 是否为有限的正数 |
| `annotationArrowPath(start, end, bend?)` | `CanvasItemsLayer`、`CanvasToolbar` | 起点、终点和相对于绘制方向的弯曲方向 | 带开放尖端的曲线箭头。省略方向时使用默认右弯，以兼容旧箭头 |
| `curvePath(curve)` | `MindMapLayer` | 曲线的端点和控制点 | 用于显示或点选的曲线路径 |
