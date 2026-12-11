import type { Metadata } from "next";
import "./globals.css";
import { dirFor } from "@/lib/i18n";
import { getLang } from "@/lib/lang-server";

export const metadata: Metadata = {
  title: { default: "EDUVERSE — self-hosted learning", template: "%s · EDUVERSE" },
  description: "EDUVERSE is a complete learning platform: courses, assessments, certificates and a grounded study assistant.",
  icons: { icon: "/icon.svg" },
  openGraph: { title: "EDUVERSE", description: "Self-hosted learning management system", type: "website" }
};

const demo = process.env.EDUVERSE_DEMO === "1";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} dir={dirFor(lang)}>
      <body>
        {demo ? (
          <div className="demo-bar">
            Live demo · sample data only · changes reset when the server restarts · uploads and the study assistant need a real server
            (see LOCAL_SETUP.md)
          </div>
        ) : null}
        {children}
      <footer style={{textAlign:"center",padding:"14px 16px",fontSize:13,opacity:0.75}}><span dir="rtl" lang="ar">© احمد عصام محمد توفيق حسن</span></footer></body>
    </html>
  );
}
