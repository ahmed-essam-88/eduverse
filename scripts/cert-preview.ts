import fs from "node:fs";
import { renderCertificatePdf } from "../src/lib/certificates";

async function main() {
  fs.mkdirSync("tmp", { recursive: true });
  const latin = await renderCertificatePdf({
    studentName: "Mariam Adel",
    courseTitle: "Foundations of Machine Learning",
    instructorName: "Dr. Sara Hassan",
    issuedAt: new Date().toISOString(),
    code: "EDU-NLS-DXA-8N2",
    finalScore: 87,
    verifyUrl: "https://eduverse.example.com/verify/EDU-NLS-DXA-8N2"
  });
  fs.writeFileSync("tmp/certificate-latin.pdf", latin);
  const arabic = await renderCertificatePdf({
    studentName: "أحمد عصام محمد",
    courseTitle: "أساسيات تعلم الآلة",
    instructorName: "د. سارة حسن",
    issuedAt: new Date().toISOString(),
    code: "EDU-ARB-123-456",
    finalScore: 92,
    verifyUrl: "https://eduverse.example.com/verify/EDU-ARB-123-456"
  });
  fs.writeFileSync("tmp/certificate-arabic.pdf", arabic);
  console.log("wrote tmp/certificate-latin.pdf and tmp/certificate-arabic.pdf");
}
main();
