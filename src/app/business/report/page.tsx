// src/app/business/report/page.tsx
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FaArrowLeft, FaDownload } from "react-icons/fa";
import { toast } from "sonner";
import PeriodGate from "../../components/PeriodGate";
import {
  generateBusinessPdf,
  type IBusinessProfitReport,
} from "@/lib/generate-business-pdf";
import { downloadBlob, slugifyFilename } from "@/lib/generate-period-docx";
import { formatDateInputValue, localDateInputValue } from "@/lib/date-input";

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

// "2026-10" -> "Oct 2026" (same formatting the PDF itself uses)
const formatMonth = (month: string) => {
  const [year, m] = month.split("-").map(Number);
  if (!year || !m || m > 12) return month;
  return `${MONTHS_SHORT[m - 1]} ${year}`;
};

const money = (n: number) => `৳${n.toLocaleString("en-US")}`;

export default function BusinessReportPage() {
  return (
    <PeriodGate>
      <BusinessReportContent />
    </PeriodGate>
  );
}

function BusinessReportContent() {
  const [data, setData] = useState<IBusinessProfitReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/reports/business-profits`);
        if (!res.ok) throw new Error("Failed to fetch report data");
        const report: IBusinessProfitReport = await res.json();
        if (!cancelled) setData(report);
      } catch (err) {
        console.error(err);
        if (!cancelled) setError("Could not load the business profit report.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDownload = () => {
    if (!data) return;
    downloadBlob(
      generateBusinessPdf(data),
      `${slugifyFilename("business_profit_report")}_${localDateInputValue()}.pdf`,
    );
    toast.success("PDF report downloaded");
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-4">
        {/* Actions */}
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/business"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-card text-foreground text-sm font-medium hover:bg-muted transition active:scale-[0.98]"
          >
            <FaArrowLeft className="text-xs" />
            Back
          </Link>
          <button
            onClick={handleDownload}
            disabled={!data}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 active:scale-[0.98] transition disabled:opacity-50"
          >
            <FaDownload className="text-xs" />
            Download PDF
          </button>
        </div>

        {loading ? (
          <p className="text-muted-foreground text-center py-8">Loading...</p>
        ) : error || !data ? (
          <p className="text-center text-red-500 py-8">{error}</p>
        ) : (
          /* Paper — mirrors the periods ReportPreviewModal layout */
          <div className="bg-white text-neutral-900 rounded-lg shadow-md p-6 md:p-8 mx-auto max-w-2xl text-[13px] leading-relaxed">
            <h1 className="text-center text-2xl font-bold text-green-700 mb-1">
              Amar Kharcha
            </h1>
            <p className="text-center text-xs text-neutral-500 mb-6 uppercase tracking-wider">
              Business Profit Report
            </p>

            <div className="space-y-1 mb-6">
              <p>
                <span className="font-semibold">Generated:</span>{" "}
                {formatDateInputValue(data.generatedAt)}
              </p>
            </div>

            {data.profits.length === 0 ? (
              <p className="text-center text-neutral-500 py-6 italic">
                No profit records found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-green-50 text-green-800">
                      <th className="text-left px-3 py-2 border border-neutral-200 font-semibold whitespace-nowrap">
                        Date
                      </th>
                      <th className="text-left px-3 py-2 border border-neutral-200 font-semibold">
                        Company
                      </th>
                      <th className="text-right px-3 py-2 border border-neutral-200 font-semibold whitespace-nowrap">
                        Profit Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.profits.map((row) => (
                      <tr
                        key={
                          row._id ?? `${row.month}-${row.company}-${row.amount}`
                        }
                        className="even:bg-neutral-50"
                      >
                        <td className="px-3 py-2 border border-neutral-200 whitespace-nowrap">
                          {formatMonth(row.month)}
                        </td>
                        <td className="px-3 py-2 border border-neutral-200">
                          {row.company}
                        </td>
                        <td className="px-3 py-2 border border-neutral-200 text-right whitespace-nowrap">
                          {money(row.amount)}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-neutral-100 font-bold">
                      <td
                        className="px-3 py-2 border border-neutral-200"
                        colSpan={2}
                      >
                        Total Investment
                      </td>
                      <td className="px-3 py-2 border border-neutral-200 text-right whitespace-nowrap">
                        {money(data.totalInvestment)}
                      </td>
                    </tr>
                    <tr className="bg-neutral-100 font-bold">
                      <td
                        className="px-3 py-2 border border-neutral-200"
                        colSpan={2}
                      >
                        Total Profit
                      </td>
                      <td className="px-3 py-2 border border-neutral-200 text-right text-green-700 whitespace-nowrap">
                        {money(data.totalProfit)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}

            {data.profits.length === 0 && (
              <div className="mt-6 space-y-1 border-t border-neutral-200 pt-4">
                <p className="flex justify-between font-bold">
                  <span>Total Investment</span>
                  <span>{money(data.totalInvestment)}</span>
                </p>
                <p className="flex justify-between font-bold">
                  <span>Total Profit</span>
                  <span className="text-green-700">
                    {money(data.totalProfit)}
                  </span>
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
