"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {ExportReceipt} from "./ExportReceipt";
import EvalHelp from "./EvalHelp";
import { SettingsDialog } from "./SettingsDialog";
import { useSettings } from "@/lib/settings";

const NAV = [
  { href: "/", label: "文本复核", en: "" },
  { href: "/workspace", label: "我的文稿", en: "" },
  { href: "/compare", label: "版本对照", en: "" },
  { href: "/bad-cases", label: "低分记录", en: "" },
  { href: "/validation", label: "裁判校验", en: "" },
  { href: "/aigc", label: "AIGC 规则对照", en: "" },
  { href: "/iteration", label: "迭代记录", en: "" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const currentPath =
    pathname.replace(/^\/llm-output-eval/, "").replace(/\/$/, "") || "/";
  const [open, setOpen] = useState(false);
  const { settings, update, hasKey, loaded, notice } = useSettings();

  return (
    <div className="eval-shell min-h-screen text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="eval-header mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="eval-header-left flex items-center gap-6">
            <Link href="/" className="font-semibold tracking-tight">
              <svg className="eval-mark" viewBox="0 0 28 28" aria-hidden="true"><path d="M10 5H4v18h6M18 5h6v18h-6" fill="none" stroke="currentColor" strokeWidth="2"/><path d="m10 15 3 3 6-8" fill="none" stroke="currentColor" strokeWidth="2"/></svg><span className="eval-wordmark">
                Eval Lab<span>文本评测与人工复核</span>
              </span>
            </Link>
            <details className="lab-index"><summary>工作台导航</summary>
            <nav
              className="eval-nav flex gap-1 text-sm"
              aria-label="评测工具导航"
            >
              {NAV.map((n) => {
                const active = currentPath === n.href;
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    onClick={e=>e.currentTarget.closest("details")?.removeAttribute("open")}
                    aria-current={active ? "page" : undefined}
                    className={`rounded-md px-3 py-1.5 ${
                      active
                        ? "bg-zinc-900 text-white"
                        : "text-zinc-600 hover:bg-zinc-100"
                    }`}
                  >
                    {n.label}
                    {n.en && (
                      <span className="ml-1 text-xs opacity-60">{n.en}</span>
                    )}
                  </Link>
                );
              })}
            </nav></details>
          </div>
          <button id="interface-settings"
            onClick={() => setOpen(true)}
            className="flex items-center gap-2 rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100"
          >
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                !loaded
                  ? "bg-zinc-300"
                  : hasKey
                    ? "bg-emerald-500"
                    : "bg-zinc-400"
              }`}
            />
            {loaded && hasKey ? settings.model : "接口设置（可选）"}
          </button>
        </div>
      </header>
      <main className="eval-main mx-auto max-w-6xl px-4 py-6">{children}</main>
      <EvalHelp/>
      <ExportReceipt/>
      <footer className="eval-footer mx-auto max-w-6xl px-4 pb-8 pt-4 text-xs text-zinc-600">
        默认是历史回放。自己的文本也可直接人工审阅，或交给已有AI评测后带回结果复核；本站不观察外部执行。可选接口仅在明确请求时调用，Key只留当前页面内存。
        {notice}
        <a href="https://github.com/AndyZhang666666/llm-output-eval">
          源码与更新记录
        </a>
      </footer>
      {open && (
        <SettingsDialog
          settings={settings}
          onSave={update}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
