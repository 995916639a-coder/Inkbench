# GitHub 检查和 Linux 打包

GitHub Actions 在 Linux 上检查推送和 Pull Request。合并到 `main` 后，同一次运行会在检查通过后生成并上传 `.deb`。

## GitHub 检查

| 项目 | 配置 |
| --- | --- |
| 触发 | 推送到 `main` 或发起、更新面向 `main` 的 Pull Request。 |
| 环境 | Ubuntu runner 和 Node.js 24。 |
| 步骤 | 安装锁定依赖，运行 TypeScript 类型检查和自动化测试。Pull Request 构建界面与 Electron 入口，`main` 的推送完成构建并打包。 |
| 产物 | 成功的 `main` 运行提供 `inkbench-linux-amd64`，其中包含以应用版本命名的 `.deb`。如果该版本尚未发布，工作流还会创建对应的 GitHub Release。 |

工作流位于 `.github/workflows/ci.yml`。本地可运行 `ONNXRUNTIME_NODE_INSTALL=skip npm ci`、`npm run typecheck`、`npm test` 和 `npm run build` 复现检查。自动化测试覆盖导图生成、连线、布局、旧版画布读写以及翻译格式保留。

打包会运行 `npm run prepare:models` 下载固定版本的中英模型并校验 SHA-256，已校验的文件会复用。安装包包含 CPU 推理引擎、模型和分发许可。模型下载发生在构建环节，安装后的桌面程序从本地读取模型。[模型说明](translation-model-notices.md)

## 下载安装包

从项目的 Releases 页面打开所需版本，在 Assets 下载 `.deb`。也可以在 Actions 的 Build 运行底部下载 Artifacts 中的安装包。[GitHub Releases](https://github.com/995916639a-coder/Inkbench/releases) · [GitHub Actions](https://github.com/995916639a-coder/Inkbench/actions/workflows/ci.yml)

发布版本取自 `package.json`，标签指向产出安装包的提交，说明取自 `update.md` 的同版本小节。以后发布新版本时一并更新版本号和对应公告。同一版本的后续合并继续生成 Artifacts，已有 Release 的安装包保留。

应用内更新读取公开仓库的最新稳定 Release 和 GitHub 为资产生成的 SHA-256。保持稳定版本标签为 `vX.Y.Z`，并附上 `inkbench_X.Y.Z_amd64.deb`。现有发布流程即可提供这些内容。1.3.0 是首个带更新入口的版本，升级验证可在隔离环境中从它安装更高版本，确认工作区原文件和升级前备份都能读取。

本机也可以运行 `npm run package:linux`，在 `release/` 生成 `.deb`。安装后检查窗口启动时最大化、可按 F11 还原窗口，并确认重启后工作区可恢复。
