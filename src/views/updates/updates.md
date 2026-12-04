# 更新公告

## 怎么用

点击侧栏左下角的「更新公告」。弹窗顶部显示当前版本和检查结果。有新版本时，可先看 GitHub 发布说明，再点「更新到」选择「稍后」或「下载并安装」。下载安装包期间可取消。系统要求授权时，在系统提示里确认。安装成功后会自动重启，工作区从原位置继续加载。点关闭按钮或按 Esc 返回工作台。

## 代码怎么走

| 文件或入口 | 调用方 | 输入与效果 |
| --- | --- | --- |
| `Sidebar.tsx` 的 `onShowUpdates()` | 侧栏的公告按钮 | 通知工作台打开公告。 |
| `UpdatesDialog`，`UpdatesDialog.tsx` | `App` | 打开后调用 `AppUpdates.check()`，订阅更新进度并渲染远端说明和本地公告。用户关闭弹窗时调用 `onClose()`。 |
| `UpdateControls`，`UpdateControls.tsx` | `UpdatesDialog` | 根据检查结果和安装状态显示版本、确认选项、进度与失败反馈。 |
| `updates.css` | `UpdatesDialog` | 定义公告的布局、样式和滚动区域。 |

每次更新把版本标题和本次变更补到 [update.md](../../../update.md) 顶部。构建时会把内容打包进桌面版和浏览器预览。

桌面安装流程见 [应用更新](../../function/app-update/app-update.md)。
