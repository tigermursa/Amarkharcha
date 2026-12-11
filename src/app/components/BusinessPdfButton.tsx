// src/app/components/BusinessPdfButton.tsx
"use client";

import Link from "next/link";
import { FaFilePdf } from "react-icons/fa";

export default function BusinessPdfButton() {
  return (
    <Link
      href="/business/report"
      className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-muted text-foreground text-sm font-medium hover:opacity-90 active:scale-[0.98] transition"
    >
      <FaFilePdf className="text-xs text-red-500" />
      Generate PDF
    </Link>
  );
}
