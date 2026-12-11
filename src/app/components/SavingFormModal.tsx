// src/app/components/SavingFormModal.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { FaTimes } from "react-icons/fa";
import { toast } from "sonner";
import {
  useAddSavingsTransactionMutation,
  useUpdateSavingsTransactionMutation,
} from "@/lib/services/api";
import type { ISavingsTransaction, SavingsType } from "@/types";
import { localDateInputValue, toDateInputValue } from "@/lib/date-input";

const initialForm = {
  title: "",
  amount: "",
  description: "",
  date: localDateInputValue(),
};

export default function SavingFormModal({
  open,
  onClose,
  type,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  type: SavingsType;
  editing: ISavingsTransaction | null;
}) {
  const [addRecord, { isLoading: adding }] = useAddSavingsTransactionMutation();
  const [updateRecord, { isLoading: updating }] =
    useUpdateSavingsTransactionMutation();

  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const isEditing = !!editing;
  const saving = adding || updating;

  // Prefill only on the closed→open transition; a newly added record keeps
  // the previously selected date (mirrors IncomeFormModal).
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    setError("");
    if (editing) {
      setForm({
        title: editing.title,
        amount: String(editing.amount),
        description: editing.description || "",
        date: toDateInputValue(editing.date),
      });
    } else {
      setForm((prev) => ({
        ...initialForm,
        date: prev.date || localDateInputValue(),
      }));
    }
  }, [open, editing]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, saving, onClose]);

  if (!open) return null;

  const recordType = editing?.type ?? type;
  const isExpense = recordType === "expense";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const amt = Number(form.amount);
    if (!form.title.trim()) return setError("Title is required");
    if (!Number.isFinite(amt) || amt <= 0)
      return setError("Amount must be a positive number");
    if (!form.date) return setError("Date is required");

    const payload = {
      title: form.title.trim(),
      amount: amt,
      description: form.description.trim(),
      date: form.date,
    };

    try {
      if (isEditing) {
        await updateRecord({
          id: editing._id as string,
          body: payload,
        }).unwrap();
        toast.success(isExpense ? "Expense updated" : "Saving updated");
      } else {
        await addRecord({ type: recordType, ...payload }).unwrap();
        toast.success(isExpense ? "Expense added" : "Saving added");
      }
      onClose();
    } catch (err: any) {
      const msg = err?.data?.error || "Something went wrong";
      setError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={() => !saving && onClose()}
        aria-hidden
      />
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-card border border-border shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border sticky top-0 bg-card z-10">
          <h2 className="font-semibold text-foreground">
            {isEditing
              ? isExpense
                ? "Edit Expense"
                : "Edit Saving"
              : isExpense
                ? "Add Expense from Savings"
                : "Add Saving"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition disabled:opacity-40"
          >
            <FaTimes />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/10 text-red-500 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium mb-1 text-foreground">
              Title *
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
              placeholder={
                isExpense ? "e.g. Emergency repair" : "e.g. Salary savings"
              }
              className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1 text-foreground">
              Amount (৳) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              required
              placeholder="e.g. 5000"
              className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1 text-foreground">
              Date *
            </label>
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              required
              className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1 text-foreground">
              Description
            </label>
            <textarea
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              rows={2}
              placeholder="Optional"
              className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-border sticky bottom-0 bg-card">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-lg border border-border bg-background text-foreground text-sm font-medium hover:bg-muted transition disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition active:scale-[0.98] disabled:opacity-50"
          >
            {saving
              ? "Saving..."
              : isEditing
                ? "Save"
                : isExpense
                  ? "Add Expense"
                  : "Add Saving"}
          </button>
        </div>
      </form>
    </div>
  );
}
