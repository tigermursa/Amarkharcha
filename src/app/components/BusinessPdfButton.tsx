// src/app/components/BusinessPdfButton.tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FaDownload, FaFilePdf, FaTimes } from "react-icons/fa";
import { toast } from "sonner";
import {
  generateBusinessPdf,
  type IBusinessProfitReport,
} from "@/lib/generate-business-pdf";
import { downloadBlob, slugifyFilename } from "@/lib/generate-period-docx";
import { localDateInputValue } from "@/lib/date-input";

export default function BusinessPdfButton() {
  const [loading, setLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const urlRef = useRef<string | null>(null);

  const closePreview = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setPreviewUrl(null);
    setBlob(null);
  }, []);

  // Revoke the preview URL on unmount.
  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  // Escape key + body scroll lock while preview is open
  useEffect(() => {
    if (!previewUrl) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePreview();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [previewUrl, closePreview]);

  const handleGenerate = async () => {
    setLoading(true);
    const loadingId = toast.loading("Preparing business profit report...");
    try {
      const res = await fetch(`/api/reports/business-profits`);
      if (!res.ok) throw new Error("Failed to fetch report data");
      const data: IBusinessProfitReport = await res.json();

      const pdfBlob = generateBusinessPdf(data);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = URL.createObjectURL(pdfBlob);
      setBlob(pdfBlob);
      setPreviewUrl(urlRef.current);
      toast.success("Preview ready", { id: loadingId });
    } catch (err) {
      console.error(err);
      toast.error("Could not generate PDF report", { id: loadingId });
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!blob) return;
    downloadBlob(
      blob,
      `${slugifyFilename("business_profit_report")}_${localDateInputValue()}.pdf`,
    );
    toast.success("PDF report downloaded");
    closePreview();
  };

  return (
    <>
      <button
        onClick={handleGenerate}
        disabled={loading}
        className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-muted text-foreground text-sm font-medium hover:opacity-90 active:scale-[0.98] transition disabled:opacity-50"
      >
        <FaFilePdf className="text-xs text-red-500" />
        {loading ? "Generating..." : "Generate PDF"}
      </button>

      {previewUrl && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 md:p-6">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={closePreview}
            aria-hidden
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Business profit report preview"
            className="relative w-full max-w-3xl max-h-[92vh] flex flex-col rounded-2xl bg-card border border-border shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
              <div className="flex items-center gap-2 min-w-0">
                <FaFilePdf className="text-red-500 text-lg shrink-0" />
                <h2 className="font-semibold text-foreground truncate">
                  Business Profit Report — Preview
                </h2>
              </div>
              <button
                onClick={closePreview}
                aria-label="Close"
                className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted active:scale-95 transition"
              >
                <FaTimes />
              </button>
            </div>

            <iframe
              src={previewUrl}
              title="Business Profit Report preview"
              className="w-full flex-1 min-h-[55vh] bg-muted"
            />

            <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-border">
              <button
                onClick={closePreview}
                className="px-4 py-2 rounded-lg bg-muted text-foreground text-sm font-medium hover:opacity-90 active:scale-[0.98] transition"
              >
                Close
              </button>
              <button
                onClick={handleDownload}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 active:scale-[0.98] transition"
              >
                <FaDownload className="text-xs" />
                Download PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
