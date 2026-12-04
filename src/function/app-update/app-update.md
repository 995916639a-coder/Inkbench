# 应用更新

桌面用户在「更新公告」顶部查看版本状态。确认更新后，应用从 GitHub Releases 下载官方安装包，校验 SHA-256，通过系统包管理器原地升级。适用于 Ubuntu 和 Debian 的 amd64 `.deb` 安装。

| 文件或入口 | 调用方 | 输入与效果 |
| --- | --- | --- |
| `index.ts` | 工作台、公告和桌面桥接层 | 提供 `AppUpdates` 和版本状态、进度、安装结果类型。 |
| `readLatestRelease(response, current, architecture)` | 桌面端 `createAppUpdates()` | 读 GitHub 的稳定版本信息，按数值比较版本，只接受预期仓库地址和架构。新版缺少可校验的包时仍可展示公告。 |
| `createAppUpdates()`，`desktop/appUpdates.ts` | `desktop/main.ts` | 自动检查复用十分钟内的成功结果，手动检查即时查询。管理单次下载和安装，向窗口报告进度。 |
| `downloadRelease()`，`desktop/appUpdates.ts` | `createAppUpdates().install()` | 将安装包流式写到私有临时目录，核对字节数和 SHA-256。取消、失败和成功时清理临时文件。 |
| `desktop/install-update.sh` | `createAppUpdates().install()` | 通过系统授权启动固定的安装脚本。脚本在 root 所有的目录中再次校验安装包，检查包名、版本和架构，再调用 APT 升级。 |

正式安装前，主进程等待工作区保存完成，并在原数据目录写入一份 `workspace.before-update.json`。每次升级备份最近一次安装前的数据。APT 管理应用安装目录，工作区继续由应用在原位置读写。安装成功后，主进程沿用窗口关闭时的保存流程，再启动新版本。浏览器预览可以演示确认和进度交互，系统授权由桌面版处理。
