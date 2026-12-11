// src/lib/generate-business-pdf.ts
//
// Dependency-free PDF writer for the all-time Business Profit Report.
// The project has no PDF library (period reports use DOCX), so this builds
// a minimal valid PDF (Helvetica, WinAnsi) by hand: catalog/pages/fonts +
// one content stream per page, correct xref offsets, %PDF-1.4 header.
// All text is sanitized to printable ASCII first (e.g. ৳ -> "BDT ").

import { formatDateInputValue } from "./date-input";

export interface IBusinessProfitReport {
  profits: { _id?: string; month: string; company: string; amount: number }[];
  totalInvestment: number;
  totalProfit: number;
  generatedAt: string;
}

const PAGE_W = 595; // A4
const PAGE_H = 842;
const MARGIN = 48;
const RIGHT = PAGE_W - MARGIN;
const COL_DATE = MARGIN;
const COL_COMPANY = 140;
const ROW_H = 20;
const BOTTOM = 96; // keep clear of footer + totals block

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const escapePdfText = (text: string) =>
  text
    .replace(/৳/g, "BDT ")
    .replace(/[^\x20-\x7E]/g, "-")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");

// "2026-10" -> "Oct 2026"; anything else falls back to the raw value.
const formatMonth = (month: string) => {
  const [year, m] = month.split("-").map(Number);
  if (!year || !m || m > 12) return month;
  return `${MONTHS_SHORT[m - 1]} ${year}`;
};

const money = (n: number) => `BDT ${n.toLocaleString("en-US")}`;

// Approx Helvetica width (digits are 0.556em) for right-aligned text.
const textWidth = (text: string, fontSize: number) =>
  fontSize * 0.556 * text.length;

interface Page {
  content: string;
}

export function generateBusinessPdf(data: IBusinessProfitReport): Blob {
  const pages: Page[] = [];
  let page: Page = { content: "" };
  pages.push(page);

  const text = (
    str: string,
    x: number,
    y: number,
    size: number,
    bold = false,
    color = "0 0 0 rg",
  ) => {
    page.content += `BT /${bold ? "F2" : "F1"} ${size} Tf ${color} ${x} ${y} Td (${escapePdfText(str)}) Tj ET\n`;
  };

  const rightText = (
    str: string,
    xRight: number,
    y: number,
    size: number,
    bold = false,
  ) => {
    text(str, Math.round(xRight - textWidth(str, size)), y, size, bold);
  };

  const headerRow = (y: number) => {
    text("Date", COL_DATE, y, 10, true, "0.11 0.37 0.13 rg");
    text("Company", COL_COMPANY, y, 10, true, "0.11 0.37 0.13 rg");
    rightText("Profit Amount", RIGHT, y, 10, true);
    page.content += `0.8 0.8 0.8 RG 0.5 w ${MARGIN} ${y - 6} m ${RIGHT} ${y - 6} l S\n`;
    return y - 26;
  };

  const newPage = () => {
    page = { content: "" };
    pages.push(page);
    text("Business Profit Report (continued)", MARGIN, PAGE_H - 56, 13, true);
    return headerRow(PAGE_H - 84);
  };

  // Title block (first page only)
  text(
    "Amar Kharcha",
    PAGE_W / 2 - 62,
    PAGE_H - 64,
    22,
    true,
    "0.18 0.49 0.2 rg",
  );
  text("Business Profit Report", MARGIN, PAGE_H - 100, 18, true);
  text(
    `Generated: ${formatDateInputValue(data.generatedAt)}`,
    MARGIN,
    PAGE_H - 122,
    11,
    false,
    "0.4 0.4 0.4 rg",
  );

  let y = headerRow(PAGE_H - 150);

  if (data.profits.length === 0) {
    text("No profit records found.", COL_DATE, y, 11, false, "0.4 0.4 0.4 rg");
    y -= ROW_H;
  } else {
    for (const row of data.profits) {
      if (y < BOTTOM) y = newPage();
      const company =
        row.company.length > 52
          ? `${row.company.slice(0, 49)}...`
          : row.company;
      text(formatMonth(row.month), COL_DATE, y, 10);
      text(company, COL_COMPANY, y, 10);
      rightText(money(row.amount), RIGHT, y, 10);
      y -= ROW_H;
    }
  }

  // Totals block — move to a fresh page if it would not fit.
  if (y < BOTTOM + 30) y = newPage() + 6;
  page.content += `0.7 0.7 0.7 RG 0.5 w ${MARGIN} ${y + 14} m ${RIGHT} ${y + 14} l S\n`;
  text("Total Investment:", COL_DATE, y - 4, 12, true);
  rightText(money(data.totalInvestment), RIGHT, y - 4, 12, true);
  text("Total Profit:", COL_DATE, y - 26, 12, true);
  rightText(money(data.totalProfit), RIGHT, y - 26, 12, true);

  // Assemble objects: 1 catalog, 2 pages, 3/4 fonts, then page+content pairs.
  const objects: string[] = [];
  const pageIds: number[] = [];
  let nextId = 5;
  const pageObjIds: number[] = [];
  const contentObjIds: number[] = [];
  for (let i = 0; i < pages.length; i++) {
    pageObjIds.push(nextId++);
    contentObjIds.push(nextId++);
    pageIds.push(pageObjIds[i]);
  }

  objects[1] = `<< /Type /Catalog /Pages 2 0 R >>`;
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`;
  objects[3] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>`;
  objects[4] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>`;

  pages.forEach((p, i) => {
    objects[pageObjIds[i]] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Contents ${contentObjIds[i]} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>`;
    objects[contentObjIds[i]] =
      `<< /Length ${p.content.length} >>\nstream\n${p.content}endstream`;
  });

  // Page numbers into each content stream would shift offsets, so instead
  // the header/footer text already drawn suffices; assemble with xref.
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (let id = 1; id < nextId; id++) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${nextId}\n0000000000 65535 f \n`;
  for (let id = 1; id < nextId; id++) {
    pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${nextId} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  return new Blob([new TextEncoder().encode(pdf)], {
    type: "application/pdf",
  });
}
