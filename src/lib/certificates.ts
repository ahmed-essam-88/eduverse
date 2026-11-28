import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import ArabicReshaper from "arabic-reshaper";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function certificateCode(): string {
  const bytes = crypto.randomBytes(9);
  let out = "";
  for (let i = 0; i < 9; i++) {
    if (i > 0 && i % 3 === 0) out += "-";
    out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `EDU-${out}`;
}

function hasArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

/** Convert Arabic to presentation forms in the visual order PDF drawing expects. */
export function toVisual(text: string): string {
  if (!hasArabic(text)) return text;
  return ArabicReshaper.convertArabic(text);
}

type Fonts = { latin: PDFFont; latinBold: PDFFont; arabic: PDFFont | null; arabicBold: PDFFont | null };

async function loadFonts(pdf: PDFDocument): Promise<Fonts> {
  const dir = path.join(process.cwd(), "public", "fonts");
  const regularPath = path.join(dir, "NotoSans-Regular.ttf");
  const boldPath = path.join(dir, "NotoSans-Bold.ttf");
  const arabicPath = path.join(dir, "NotoSansArabic-Regular.ttf");
  const arabicBoldPath = path.join(dir, "NotoSansArabic-Bold.ttf");
  if (!fs.existsSync(regularPath) || !fs.existsSync(boldPath)) {
    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    return { latin: regular, latinBold: await pdf.embedFont(StandardFonts.HelveticaBold), arabic: null, arabicBold: null };
  }
  pdf.registerFontkit(fontkit);
  const latin = await pdf.embedFont(fs.readFileSync(regularPath), { subset: true });
  const latinBold = await pdf.embedFont(fs.readFileSync(boldPath), { subset: true });
  const arabic = fs.existsSync(arabicPath) ? await pdf.embedFont(fs.readFileSync(arabicPath), { subset: true }) : null;
  const arabicBold = fs.existsSync(arabicBoldPath) ? await pdf.embedFont(fs.readFileSync(arabicBoldPath), { subset: true }) : null;
  return { latin, latinBold, arabic, arabicBold };
}

function latinSafe(text: string): string {
  return text.replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "").trim();
}

export type CertificateInput = {
  studentName: string;
  courseTitle: string;
  instructorName: string;
  issuedAt: string;
  code: string;
  finalScore: number;
  verifyUrl: string;
};

export async function renderCertificatePdf(input: CertificateInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`EDUVERSE certificate ${input.code}`);
  pdf.setAuthor("EDUVERSE");
  pdf.setSubject(input.courseTitle);
  const fonts = await loadFonts(pdf);
  const page = pdf.addPage([842, 595]);
  const { width, height } = page.getSize();

  const navy = rgb(0.043, 0.063, 0.125);
  const brand = rgb(0.208, 0.388, 1);
  const mint = rgb(0.086, 0.725, 0.478);
  const grey = rgb(0.42, 0.45, 0.52);

  page.drawRectangle({ x: 0, y: height - 96, width, height: 96, color: navy });
  page.drawRectangle({ x: 0, y: height - 100, width, height: 4, color: brand });
  page.drawRectangle({ x: 0, y: 0, width, height: 8, color: mint });

  const arabic = (text: string) => fonts.arabic !== null && hasArabic(text);
  const prep = (text: string, bold = false): { text: string; font: PDFFont } => {
    if (arabic(text)) return { text: toVisual(text), font: (bold ? fonts.arabicBold : fonts.arabic) as PDFFont };
    return { text: fonts.arabic ? text : latinSafe(text), font: bold ? fonts.latinBold : fonts.latin };
  };
  const center = (text: string, size: number, bold: boolean, y: number, color = navy) => {
    const { text: value, font } = prep(text, bold);
    if (!value) return;
    const w = font.widthOfTextAtSize(value, size);
    page.drawText(value, { x: (width - w) / 2, y, size, font, color });
  };

  center("EDUVERSE", 26, true, height - 58, rgb(1, 1, 1));
  center("AI-POWERED LEARNING PLATFORM", 9, false, height - 78, rgb(0.72, 0.78, 0.95));

  center("CERTIFICATE OF COMPLETION", 13, true, height - 150, brand);
  center("This certifies that", 12, false, height - 190, grey);

  const nameSize = input.studentName.length > 28 ? 30 : 38;
  center(input.studentName, nameSize, true, height - 250);

  page.drawLine({ start: { x: width / 2 - 150, y: height - 270 }, end: { x: width / 2 + 150, y: height - 270 }, thickness: 1, color: rgb(0.85, 0.87, 0.92) });

  center("has successfully completed the course", 12, false, height - 300, grey);

  const titleSize = input.courseTitle.length > 48 ? 17 : 22;
  center(input.courseTitle, titleSize, true, height - 340, navy);

  center(`Final assessment score: ${input.finalScore}%`, 11, false, height - 372, grey);

  const issued = new Date(input.issuedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  page.drawText(issued, { x: 72, y: 92, size: 10, font: fonts.latin, color: grey });
  page.drawText("Issued", { x: 72, y: 108, size: 8, font: fonts.latin, color: grey });

  const codeText = input.code;
  const codeWidth = fonts.latinBold.widthOfTextAtSize(codeText, 11);
  page.drawText(codeText, { x: (width - codeWidth) / 2, y: 92, size: 11, font: fonts.latinBold, color: navy });
  const verifyLabel = "Verification code";
  const vlWidth = fonts.latin.widthOfTextAtSize(verifyLabel, 8);
  page.drawText(verifyLabel, { x: (width - vlWidth) / 2, y: 108, size: 8, font: fonts.latin, color: grey });

  const signer = prep(input.instructorName);
  if (signer.text) {
    const w = signer.font.widthOfTextAtSize(signer.text, 10);
    page.drawText(signer.text, { x: width - 72 - w, y: 92, size: 10, font: signer.font, color: navy });
    page.drawText("Instructor", { x: width - 72 - fonts.latin.widthOfTextAtSize("Instructor", 8), y: 108, size: 8, font: fonts.latin, color: grey });
  }

  const verifyText = input.verifyUrl;
  if (verifyText) {
    const w = fonts.latin.widthOfTextAtSize(verifyText, 8);
    page.drawText(verifyText, { x: (width - w) / 2, y: 56, size: 8, font: fonts.latin, color: rgb(0.55, 0.58, 0.66) });
  }

  page.drawRectangle({ x: 24, y: 24, width: width - 48, height: height - 48, borderColor: rgb(0.87, 0.89, 0.94), borderWidth: 1 });

  return pdf.save();
}
