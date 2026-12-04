# Waiguan · Codex 毛绒外观

适用于 Windows 版 Codex 桌面的 Woodfish 外观包。包含灰绒背景、奶白和黄绿消息气泡、绒毛分栏，以及白毛、黑毛两位原创立绘。立绘有连续呼吸、眨眼和风动。武器在任务进行时保持流光，有提问待回复时周期发光，有未读更新时闪一次。

## 让 Codex 安装

在 GitHub 点 **Code → Download ZIP** 并解压，或克隆仓库。用 Codex 打开解压后的仓库根目录，发送这句话。

> 读当前目录的 AGENTS.md，先检查安装计划，再用提问询问我是否允许安装 Waiguan。等我明确同意后再自动安装，并核对结果。

需要 Windows 和官方 Codex 桌面版。已安装兼容 Woodfish 时会复用。缺少依赖时，安装器会从官方发布下载指定版本并校验 SHA-256。Woodfish 启用效果时需要本机调试端口，首次启用可能重启 Codex。 [Woodfish 官方安装说明](https://github.com/woodfishhhh/Woodfish-Theme/blob/main/docs/agent-install.md)

## 手动安装与恢复

在仓库根目录运行 PowerShell 命令。计划检查只读，安装命令会在写文件前提问。输入「安装」才继续。

```powershell
.\Install.ps1 -Action Plan
.\Install.ps1 -Action Install
.\Install.ps1 -Action Verify
```

安装器会保留 `user.css` 中原有内容，并备份被更新的外观配置。撤销时会检查文件是否在安装后被修改。

```powershell
.\Install.ps1 -Action Undo
```

主题的本地文件和备份位于当前用户目录。撤销按最近一次安装恢复外观文件和参数。已安装的 Woodfish 依赖及其启动状态由 Woodfish 自己管理。

## 仓库内容

- `AGENTS.md` 记录 Codex 的安装确认流程。
- `Install.ps1` 负责预检、安装、核验和撤销。
- `theme/` 提供主题样式、两项自定义效果和运行素材。打字粒子及侧栏流光使用 Woodfish 自带效果，通过参数调整。

立绘、纹理和脚本可随本仓库下载，用于本机安装与使用。本仓库引用 Woodfish 作为独立依赖。
