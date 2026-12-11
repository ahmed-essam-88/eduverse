"use client";

import { useEffect, useState } from "react";
import type { Lang } from "@/lib/i18n";

function read(): Lang {
  if (typeof document === "undefined") return "en";
  return /(?:^|;\s*)eduverse_lang=ar(?:;|$)/.test(document.cookie) ? "ar" : "en";
}

/** Client-side language, read from the same cookie the server uses. */
export function useLang(): Lang {
  const [lang, setLang] = useState<Lang>(read);
  useEffect(() => {
    setLang(read());
    const id = window.setInterval(() => setLang(read()), 800);
    return () => window.clearInterval(id);
  }, []);
  return lang;
}
