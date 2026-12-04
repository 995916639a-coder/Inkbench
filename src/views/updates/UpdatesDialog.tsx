import { useTranslation } from "../../i18n";
import { useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";
import { X } from "lucide-react";
import Markdown from "react-markdown";
import announcement from "../../../update.md?raw";
import type { AppUpdates } from "../../function/app-update";
import { UpdateControls } from "./UpdateControls";
import "./updates.css";

interface UpdatesDialogProps {
  updates?: AppUpdates;
  onClose: () => void;
}

type Controls = ComponentProps<typeof UpdateControls>;

export function UpdatesDialog({ updates, onClose }: UpdatesDialogProps) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [check, setCheck] = useState<Controls["check"]>({ status: updates ? "checking" : "preview" });
  const [install, setInstall] = useState<Controls["install"]>(null);
  const [error, setError] = useState<Controls["error"]>(null);
  const busy = install?.phase === "downloading" || install?.phase === "installing";

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  useEffect(() => {
    if (!updates) return;
    let active = true;
    void updates.check(attempt > 0).then(
      (result) => { if (active) setCheck(result); },
      () => { if (active) setCheck({ status: "failed" }); },
    );
    return () => { active = false; };
  }, [updates, attempt]);

  useEffect(() => updates?.onProgress(setInstall), [updates]);

  async function installUpdate() {
    if (!updates || check.status !== "available" || install?.phase !== "confirming") return;
    setError(null);
    setInstall({ phase: "downloading", percent: 0 });
    const result = await updates.install(check.version).catch(() => "install-failed" as const);
    if (result === "installed") setInstall({ phase: "restarting" });
    else {
      setInstall(null);
      setError(result);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="updates-dialog"
      aria-labelledby="updates-title"
      onClose={onClose}
      onCancel={(event) => {
        if (busy || install?.phase === "confirming") event.preventDefault();
        if (install?.phase === "confirming") setInstall(null);
      }}
      onClick={(event) => {
        if (!busy && event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <header className="updates-header">
        <h1 id="updates-title">{t("更新公告")}</h1>
        <button type="button" className="icon-button" aria-label={t("关闭更新公告")} autoFocus disabled={busy}
          onClick={() => dialog.current?.close()}><X size={17} /></button>
      </header>
      <div className="updates-content">
        <UpdateControls check={check} install={install} error={error}
          onCheck={() => { setCheck({ status: "checking" }); setAttempt((value) => value + 1); }}
          onConfirm={() => { setError(null); setInstall({ phase: "confirming" }); }}
          onInstall={() => { void installUpdate(); }}
          onCancel={() => {
            if (install?.phase === "confirming") setInstall(null);
            if (install?.phase === "downloading") void updates?.cancelDownload().catch(() => {});
          }} />
        {check.status === "available" && check.notes && <div className="updates-remote-notes">
          <h2>{t("v{{version}} 更新说明", { version: check.version })}</h2>
          <Markdown skipHtml disallowedElements={["img", "h1", "h2", "h3"]} unwrapDisallowed components={{
            a: ({ children, href }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
          }}>{check.notes}</Markdown>
        </div>}
        <Markdown skipHtml components={{
          a: ({ children, href }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>,
        }}>{announcement}</Markdown>
      </div>
    </dialog>
  );
}
