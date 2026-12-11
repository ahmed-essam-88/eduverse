import { cookies } from "next/headers";

export type Lang = "en" | "ar";
export const LANG_COOKIE = "eduverse_lang";

export async function getLang(): Promise<Lang> {
  const jar = await cookies();
  return jar.get(LANG_COOKIE)?.value === "ar" ? "ar" : "en";
}

export function dirFor(lang: Lang) {
  return lang === "ar" ? "rtl" : "ltr";
}

/** Pick a string for the active language: t(lang, "English", "عربي"). */
export function t(lang: Lang, en: string, ar: string) {
  return lang === "ar" ? ar : en;
}
