"use client";

import { useSyncExternalStore } from "react";

function listen(update: () => void) {
  document.addEventListener("demo-language", update);
  return () => document.removeEventListener("demo-language", update);
}

export default function ArchiveLink() {
  const english = useSyncExternalStore(
    listen, () => document.documentElement.lang.startsWith("en"), () => false
  );
  return <a href={"/llm-output-eval/runs/" + (english ? "?lang=en" : "")}
    className="diary-link" target="_blank" rel="noopener">
    {english ? "Explore all 30 texts ↗" : "对照全部 30 份材料 ↗"}
  </a>;
}
