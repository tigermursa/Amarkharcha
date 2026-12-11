// src/app/savings/page.tsx
"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  useGetSavingsQuery,
  useDeleteSavingsTransactionMutation,
} from "@/lib/services/api";
import {
  FaEdit,
  FaMinus,
  FaMoneyBillWave,
  FaPiggyBank,
  FaPlus,
  FaTrash,
} from "react-icons/fa";
import type { ISavingsTransaction, SavingsType } from "@/types";
import PeriodGate from "@/app/components/PeriodGate";
import { useConfirm } from "@/app/components/ConfirmDialog";
import SavingFormModal from "@/app/components/SavingFormModal";
import { formatDateInputValue } from "@/lib/date-input";

const money = (n: number) => `৳${n.toLocaleString("en-US")}`;

export default function SavingsPage() {
  return (
    <PeriodGate>
      <SavingsContent />
    </PeriodGate>
  );
}

function SavingsContent() {
  const { data, isFetching } = useGetSavingsQuery();
  const [deleteRecord] = useDeleteSavingsTransactionMutation();
  const confirmDialog = useConfirm();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState<SavingsType>("saving");
  const [editing, setEditing] = useState<ISavingsTransaction | null>(null);

  const openAdd = (type: SavingsType) => {
    setModalType(type);
    setEditing(null);
    setIsModalOpen(true);
  };

  const openEdit = (record: ISavingsTransaction) => {
    setModalType(record.type);
    setEditing(record);
    setIsModalOpen(true);
  };

  const handleDelete = async (record: ISavingsTransaction) => {
    const ok = await confirmDialog({
      title: record.type === "expense" ? "Delete expense?" : "Delete saving?",
      message: `Delete "${record.title}" (${money(record.amount)})? This cannot be undone.`,
      confirmText: "Delete",
      variant: "danger",
    });
    if (!ok) return;

    try {
      await deleteRecord(record._id as string).unwrap();
      toast.success("Record deleted");
    } catch (err: any) {
      toast.error(err?.data?.error || "Failed to delete");
    }
  };

  const transactions = data?.transactions ?? [];

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground">
              Savings
            </h1>
            <p className="text-muted-foreground text-sm">
              Track money you set aside and spend from it
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => openAdd("saving")}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground font-medium text-sm transition active:scale-[0.98] hover:opacity-90"
            >
              <FaPlus className="text-xs" />
              Add Saving
            </button>
            <button
              onClick={() => openAdd("expense")}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-border bg-card text-foreground font-medium text-sm transition active:scale-[0.98] hover:bg-muted"
            >
              <FaMinus className="text-xs text-red-500" />
              Add Expense
            </button>
          </div>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-card border border-border">
            <p className="text-xs text-muted-foreground mb-1">Total Savings</p>
            <p className="text-lg md:text-xl font-bold text-green-600">
              {money(data?.totalSavings ?? 0)}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-card border border-border">
            <p className="text-xs text-muted-foreground mb-1">Total Spent</p>
            <p className="text-lg md:text-xl font-bold text-red-500">
              {money(data?.totalSpent ?? 0)}
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-card border border-border">
            <p className="text-xs text-muted-foreground mb-1">
              Available Balance
            </p>
            <p className="text-lg md:text-xl font-bold text-foreground">
              {money(data?.balance ?? 0)}
            </p>
          </div>
        </div>

        {/* History */}
        {isFetching ? (
          <p className="text-center text-muted-foreground py-12">Loading...</p>
        ) : transactions.length === 0 ? (
          <div className="p-12 rounded-2xl bg-card border border-dashed border-border text-center">
            <FaPiggyBank className="mx-auto text-3xl text-muted-foreground mb-3 opacity-50" />
            <p className="text-foreground font-medium">
              No savings records yet
            </p>
            <p className="text-muted-foreground text-sm mt-1">
              Click "Add Saving" to start building your savings.
            </p>
          </div>
        ) : (
          <div className="bg-card rounded-2xl border border-border overflow-hidden divide-y divide-border">
            {transactions.map((record) => {
              const isExpense = record.type === "expense";
              return (
                <div
                  key={record._id as string}
                  className="flex items-center justify-between gap-3 p-4 hover:bg-muted/30 transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${
                        isExpense
                          ? "bg-red-500/10 text-red-500"
                          : "bg-green-500/10 text-green-600"
                      }`}
                    >
                      {isExpense ? <FaMoneyBillWave /> : <FaPiggyBank />}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-foreground truncate">
                        {record.title}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {formatDateInputValue(record.date)}
                        {record.description && ` • ${record.description}`}
                      </p>
                      <span
                        className={`inline-block mt-1 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded ${
                          isExpense
                            ? "bg-red-500/10 text-red-500"
                            : "bg-green-500/10 text-green-600"
                        }`}
                      >
                        {isExpense ? "Expense" : "Saving"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <p
                      className={`font-bold ${
                        isExpense ? "text-red-500" : "text-green-600"
                      }`}
                    >
                      {isExpense ? "−" : "+"}
                      {money(record.amount)}
                    </p>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEdit(record)}
                        aria-label="Edit record"
                        className="p-2 rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition"
                      >
                        <FaEdit className="text-xs" />
                      </button>
                      <button
                        onClick={() => handleDelete(record)}
                        aria-label="Delete record"
                        className="p-2 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-500/10 transition"
                      >
                        <FaTrash className="text-xs" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <SavingFormModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        type={modalType}
        editing={editing}
      />
    </div>
  );
}
