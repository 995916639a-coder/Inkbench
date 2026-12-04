import { ArrowDownToLine, CheckCircle2, RefreshCw } from "lucide-react";
import { useTranslation } from "../../i18n";
import { releasesUrl } from "../../function/app-update";
import type { UpdateCheck, UpdateProgress, UpdateResult } from "../../function/app-update";
import { version } from "../../../package.json";

type CheckState = UpdateCheck | { status: "checking" | "failed" | "preview" };
type InstallState = UpdateProgress | { phase: "confirming" | "restarting" } | null;

interface UpdateControlsProps {
  check: CheckState;
  install: InstallState;
  error: UpdateResult | null;
  onCheck: () => void;
  onConfirm: () => void;
  onInstall: () => void;
  onCancel: () => void;
}

const failureMessages = {
  "download-failed": "下载或校验失败。请重试。",
  "save-failed": "无法保存或备份工作区。请先检查本地保存状态。",
  "install-failed": "系统安装失败。请检查系统授权，或在 GitHub 下载安装包。",
} as const;

export function UpdateControls({ check, install, error, onCheck, onConfirm, onInstall, onCancel }: UpdateControlsProps) {
  const { t } = useTranslation();
  const available = check.status === "available" ? check : null;
  const releaseUrl = available ? `${releasesUrl}/tag/v${available.version}` : undefined;
  const failure = error && error !== "cancelled" && error !== "installed" ? failureMessages[error] : null;
  return <section className="updates-version" aria-label={t("版本检查")}>
    <div className="updates-version-row">
      <div>
        <p className="updates-current-version">{t("当前版本")} <span>v{version}</span></p>
        <p className="updates-version-status" role="status">
          {check.status === "current" && <><CheckCircle2 size={15} />{t("当前已是最新版本")}</>}
          {check.status === "checking" && t("正在检查更新…")}
          {check.status === "failed" && t("暂时无法检查更新")}
          {check.status === "preview" && t("请在桌面版中检查更新")}
          {available && t("v{{version}} 可更新", { version: available.version })}
        </p>
      </div>
      {!install && (available?.canInstall
        ? <button className="primary-button" type="button" onClick={onConfirm}>
          <ArrowDownToLine size={15} />{t("更新到 v{{version}}", { version: available.version })}
        </button>
        : available
          ? <a className="secondary-button updates-release-link" href={releaseUrl} target="_blank" rel="noreferrer">{t("前往 GitHub 下载")}</a>
          : (check.status === "current" || check.status === "failed") &&
            <button className="secondary-button" type="button" onClick={onCheck}><RefreshCw size={14} />{t("检查更新")}</button>)}
    </div>
    {install?.phase === "confirming" && available && <div className="updates-confirm">
      <h2>{t("更新到 v{{version}}？", { version: available.version })}</h2>
      <p>{t("安装前会自动备份工作区。系统可能要求管理员授权，安装完成后应用会重启。")}</p>
      {available.bytes !== null && <p>{t("下载大小约 {{size}} MB", { size: Math.ceil(available.bytes / 1_000_000) })}</p>}
      <div className="dialog-actions">
        <button type="button" className="secondary-button" autoFocus onClick={onCancel}>{t("稍后")}</button>
        <button type="button" className="primary-button" onClick={onInstall}>{t("下载并安装")}</button>
      </div>
    </div>}
    {install?.phase === "downloading" && <div className="updates-transfer">
      <label>
        <span>{t("正在下载安装包…")} <span>{install.percent}%</span></span>
        <progress max={100} value={install.percent} />
      </label>
      <button className="secondary-button" type="button" onClick={onCancel}>{t("取消下载")}</button>
    </div>}
    {install?.phase === "installing" && <p className="updates-message" role="status">{t("正在备份并安装。请在系统提示中完成授权。")}</p>}
    {install?.phase === "restarting" && <p className="updates-message" role="status">{t("安装完成，正在重启…")}</p>}
    {failure && <p className="updates-message" role="alert">{t(failure)}</p>}
    {error === "cancelled" && <p className="updates-message" role="status">{t("已取消更新")}</p>}
    {failure && available && <a className="updates-manual-link" href={releaseUrl} target="_blank" rel="noreferrer">{t("前往 GitHub 下载")}</a>}
  </section>;
}
