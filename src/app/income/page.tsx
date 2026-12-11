// src/app/income/page.tsx
"use client";

import { useEffect, useMemo, useState } from "react";

import { toast } from "sonner";
import {
  useGetIncomesQuery,
  useDeleteIncomeMutation,
} from "@/lib/services/api";
import {
  FaPlus,
  FaEdit,
  FaTrash,
  FaMoneyBillWave,
  FaCalendarAlt,
  FaChevronDown,
} from "react-icons/fa";
import type { IIncome } from "@/types";
import PeriodGate from "@/app/components/PeriodGate";
import { useConfirm } from "@/app/components/ConfirmDialog";
import IncomeFormModal from "@/app/components/IncomeFormModal";
import { formatDateInputValue, toDateInputValue } from "@/lib/date-input";

const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function IncomePage() {
  return (
    <PeriodGate>
      <IncomeContent />
    </PeriodGate>
  );
}

function IncomeContent() {
  const { data, isFetching } = useGetIncomesQuery({ limit: 100 });
  const [deleteIncome] = useDeleteIncomeMutation();
  const confirmDialog = useConfirm();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState<IIncome | null>(null);

  // Group by month/year from the YYYY-MM-DD parts of each record's date
  // (no Date/timezone conversion, so a record can never land in the
  // neighbouring month). Each record is counted exactly once.
  const groupedIncomes = useMemo(() => {
    const groups: Record<
      string,
      { label: string; total: number; items: IIncome[] }
    > = {};
    for (const income of data?.incomes ?? []) {
      const [year, month] = toDateInputValue(income.date).split("-");
      const monthKey = `${year}-${month}`;
      if (!groups[monthKey]) {
        groups[monthKey] = {
          label: `${MONTHS_LONG[Number(month) - 1] ?? month} ${year}`,
          total: 0,
          items: [],
        };
      }
      groups[monthKey].total += income.amount;
      groups[monthKey].items.push(income);
    }
    return groups;
  }, [data]);

  // Newest month first ("YYYY-MM" sorts chronologically as a string).
  const sortedMonths = useMemo(
    () => Object.keys(groupedIncomes).sort().reverse(),
    [groupedIncomes],
  );

  const [openMonths, setOpenMonths] = useState<string[]>([]);
  // Open the newest month by default, once data first arrives.
  useEffect(() => {
    if (sortedMonths.length > 0) {
      setOpenMonths((prev) => (prev.length ? prev : [sortedMonths[0]]));
    }
  }, [sortedMonths]);

  const toggleMonth = (monthKey: string) =>
    setOpenMonths((prev) =>
      prev.includes(monthKey)
        ? prev.filter((m) => m !== monthKey)
        : [...prev, monthKey],
    );

  const handleEdit = (income: IIncome) => {
    setEditingIncome(income);
    setIsModalOpen(true);
  };

  const handleDelete = async (income: IIncome) => {
    const ok = await confirmDialog({
      title: "Delete income?",
      message: `Remove "${income.source}" (৳${income.amount})? This cannot be undone.`,
      confirmText: "Delete",
    });
    if (!ok) return;

    try {
      await deleteIncome(income._id as string).unwrap();
      toast.success("Income deleted");
    } catch (err: any) {
      toast.error(err?.data?.error || "Failed to delete");
    }
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground">
              Income Manager
            </h1>
            <p className="text-muted-foreground text-sm">
              Track your monthly income sources
            </p>
          </div>
          <button
            onClick={() => {
              setEditingIncome(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground font-medium text-sm transition active:scale-[0.98] hover:opacity-90"
          >
            <FaPlus className="text-xs" />
            Add Income
          </button>
        </div>

        {isFetching ? (
          <p className="text-center text-muted-foreground py-12">Loading...</p>
        ) : !data?.incomes.length ? (
          <div className="p-12 rounded-2xl bg-card border border-dashed border-border text-center">
            <FaMoneyBillWave className="mx-auto text-3xl text-muted-foreground mb-3 opacity-50" />
            <p className="text-foreground font-medium">No income records yet</p>
            <p className="text-muted-foreground text-sm mt-1">
              Click "Add Income" to get started.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {sortedMonths.map((monthKey) => {
              const group = groupedIncomes[monthKey];
              const isOpen = openMonths.includes(monthKey);
              return (
                <div
                  key={monthKey}
                  className="rounded-2xl bg-card border border-border overflow-hidden"
                >
                  {/* Accordion header */}
                  <button
                    onClick={() => toggleMonth(monthKey)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-3 p-4 text-left hover:bg-muted/30 transition"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <FaCalendarAlt className="text-primary text-sm shrink-0" />
                      <span className="font-semibold text-foreground truncate">
                        {group.label}
                      </span>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {group.items.length} record
                        {group.items.length === 1 ? "" : "s"}
                      </span>
                    </span>
                    <span className="flex items-center gap-3 shrink-0">
                      <span className="text-right">
                        <span className="block text-[10px] text-muted-foreground uppercase font-bold tracking-wider">
                          Total Income
                        </span>
                        <span className="block text-base font-bold text-primary">
                          ৳{group.total.toLocaleString("en-US")}
                        </span>
                      </span>
                      <FaChevronDown
                        className={`text-xs text-muted-foreground transition-transform duration-300 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </span>
                  </button>

                  {/* Accordion body — grid-rows animation, no fixed heights */}
                  <div
                    className={`grid transition-all duration-300 ease-in-out ${
                      isOpen
                        ? "grid-rows-[1fr] opacity-100"
                        : "grid-rows-[0fr] opacity-0"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="divide-y divide-border border-t border-border">
                        {group.items.map((income) => (
                          <div
                            key={income._id as string}
                            className="flex items-center justify-between p-4 hover:bg-muted/30 transition"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 shrink-0 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                                <FaMoneyBillWave />
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-foreground truncate">
                                  {income.source}
                                </p>
                                <p className="text-xs text-muted-foreground truncate">
                                  {formatDateInputValue(income.date)}
                                  {income.periodName &&
                                    ` • ${income.periodName}`}
                                </p>
                                {income.note && (
                                  <p className="text-xs text-muted-foreground/80 italic truncate mt-0.5">
                                    {income.note}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <p className="font-bold text-primary">
                                +৳{income.amount.toLocaleString("en-US")}
                              </p>
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => handleEdit(income)}
                                  className="p-2 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition"
                                >
                                  <FaEdit className="text-xs" />
                                </button>
                                <button
                                  onClick={() => handleDelete(income)}
                                  className="p-2 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition"
                                >
                                  <FaTrash className="text-xs" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal */}
      <IncomeFormModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        editingIncome={editingIncome}
      />
    </div>
  );
}
