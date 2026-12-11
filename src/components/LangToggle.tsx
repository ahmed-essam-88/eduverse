"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function LangToggle({ lang, className = "btn-ghost btn-sm" }: { lang: "en" | "ar"; className?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  function flip() {
    const next = lang === "ar" ? "en" : "ar";
    document.cookie = `eduverse_lang=${next}; path=/; max-age=31536000; samesite=lax`;
    start(() => router.refresh());
  }
  return (
    <button type="button" onClick={flip} disabled={pending} className={className} aria-label={lang === "ar" ? "Switch to English" : "التبديل للعربية"}>
      {lang === "ar" ? "English" : "العربية"}
    </button>
  );
}
