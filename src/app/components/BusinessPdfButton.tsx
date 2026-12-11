// src/app/components/BusinessPdfButton.tsx
"use client";

import { useState } from "react";
import { FaFilePdf } from "react-icons/fa";
import { toast } from "sonner";
import {
  generateBusinessPdf,
  type IBusinessProfitReport,
} from "@/lib/generate-business-pdf";
import { downloadBlob, slugifyFilename } from "@/lib/generate-period-docx";
import { localDateInputValue } from "@/lib/date-input";

export default function BusinessPdfButton() {
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    const loadingId = toast.loading("Preparing business profit report...");
    try {
      const res = await fetch(`/api/reports/business-profits`);
      if (!res.ok) throw new Error("Failed to fetch report data");
      const data: IBusinessProfitReport = await res.json();

      const blob = generateBusinessPdf(data);
      downloadBlob(
        blob,
        `${slugifyFilename("business_profit_report")}_${localDateInputValue()}.pdf`,
      );
      toast.success("PDF report downloaded", { id: loadingId });
    } catch (err) {
      console.error(err);
      toast.error("Could not generate PDF report", { id: loadingId });
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleGenerate}
      disabled={loading}
      className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-muted text-foreground text-sm font-medium hover:opacity-90 active:scale-[0.98] transition disabled:opacity-50"
    >
      <FaFilePdf className="text-xs text-red-500" />
      {loading ? "Generating..." : "Generate PDF"}
    </button>
  );
}
