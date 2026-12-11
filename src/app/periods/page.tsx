// app/periods/page.tsx
"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  formatDateInputValue,
  localDateInputValue,
  monthYearLabel,
  toDateInputValue,
} from "@/lib/date-input";
import {
  useCreatePeriodMutation,
  useDeletePeriodMutation,
  useGetPeriodsQuery,
  useSetActivePeriodMutation,
  useUpdatePeriodMutation,
} from "@/lib/services/api";
import type { IPeriodSummary } from "@/types";
import { useConfirm } from "../components/ConfirmDialog";
import PeriodDocxButton from "../components/PeriodDocxButton";
import PeriodGate from "../components/PeriodGate";

const formatMoney = (n: number) => `৳${n.toLocaleString("en-US")}`;

// Newest period first by actual dates. YYYY-MM-DD strings sort
// lexicographically = chronologically (no timezone conversion involved).
const byPeriodDateDesc = (a: IPeriodSummary, b: IPeriodSummary) =>
  b.startDate.slice(0, 10).localeCompare(a.startDate.slice(0, 10)) ||
  b.endDate.slice(0, 10).localeCompare(a.endDate.slice(0, 10));

export default function PeriodsPage() {
  return (
    <PeriodGate>
      <PeriodsContent />
    </PeriodGate>
  );
}

function PeriodsContent() {
  const { data: periods, isLoading } = useGetPeriodsQuery();
  const [createPeriod, { isLoading: creating }] = useCreatePeriodMutation();
  const [updatePeriod, { isLoading: updating }] = useUpdatePeriodMutation();
  const [deletePeriod] = useDeletePeriodMutation();
  const [setActive] = useSetActivePeriodMutation();
  const confirmDialog = useConfirm();
  const [view, setView] = useState<"periods" | "all">("periods");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<IPeriodSummary | null>(null);
  const [form, setForm] = useState({
    name: "",
    startDate: "",
    endDate: "",
    setActive: false,
  });
  const [error, setError] = useState("");

  const resetForm = () => {
    setForm({ name: "", startDate: "", endDate: "", setActive: false });
    setEditing(null);
    setShowForm(false);
    setError("");
  };

  const openNew = () => {
    const today = new Date();
    const end = new Date(today);
    end.setMonth(end.getMonth() + 1);
    setForm({
      name: "",
      startDate: localDateInputValue(today),
      endDate: localDateInputValue(end),
      setActive: !periods?.some((p) => p.isActive),
    });
    setEditing(null);
    setShowForm(true);
    setError("");
  };

  const openEdit = (p: IPeriodSummary) => {
    setEditing(p);
    setForm({
      name: p.name,
      startDate: toDateInputValue(p.startDate),
      endDate: toDateInputValue(p.endDate),
      setActive: p.isActive,
    });
    setShowForm(true);
    setError("");
  };

  const handleSubmit = async () => {
    setError("");
    if (!form.name.trim()) {
      setError("Name is required");
      return;
    }
    if (new Date(form.endDate) < new Date(form.startDate)) {
      setError("End date must be after start date");
      return;
    }

    try {
      if (editing) {
        await updatePeriod({
          id: editing._id,
          name: form.name.trim(),
          startDate: form.startDate,
          endDate: form.endDate,
        }).unwrap();
        toast.success("Period updated");
      } else {
        await createPeriod({
          name: form.name.trim(),
          startDate: form.startDate,
          endDate: form.endDate,
          setActive: form.setActive,
        }).unwrap();
        toast.success("Period created");
      }
      resetForm();
    } catch (err: any) {
      const msg = err?.data?.error || "Something went wrong";
      setError(msg);
      toast.error(msg);
    }
  };

  const handleDelete = async (p: IPeriodSummary) => {
    const ok = await confirmDialog({
      title: "Delete period?",
      message: `Delete "${p.name}"? Transactions in this period will block deletion.`,
      confirmText: "Delete",
      variant: "danger",
    });
    if (!ok) return;

    try {
      await deletePeriod(p._id).unwrap();
      toast.success(`Period "${p.name}" deleted`);
    } catch (err: any) {
      toast.error(err?.data?.error || "Failed to delete");
    }
  };

  // API already returns periods newest-first with per-period totals
  // (single aggregate over transactions by periodId — no double counting);
  // sort a copy here too so display order never depends on response order.
  const sortedPeriods = [...(periods ?? [])].sort(byPeriodDateDesc);
  const grandTotal = sortedPeriods.reduce((sum, p) => sum + p.total, 0);
  const maxTotal = sortedPeriods.reduce((max, p) => Math.max(max, p.total), 0);

  const handleActivate = async (p: IPeriodSummary) => {
    try {
      await setActive(p._id).unwrap();
      toast.success(`Switched to "${p.name}"`);
    } catch (err: any) {
      toast.error(err?.data?.error || "Failed to activate");
    }
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground">
              Periods
            </h1>
            <p className="text-muted-foreground text-sm">
              Manage your expense cycles
            </p>
          </div>
          <button
            onClick={openNew}
            className="px-4 py-2 rounded-lg bg-primary text-primary-foreground font-medium hover:opacity-90 transition"
          >
            + New Period
          </button>
        </div>

        <div
          className="inline-flex rounded-lg border border-border bg-card p-1 gap-1"
          role="tablist"
          aria-label="Periods view"
        >
          {(
            [
              { key: "periods", label: "Periods" },
              { key: "all", label: "All Periods" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              role="tab"
              aria-selected={view === tab.key}
              onClick={() => setView(tab.key)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
                view === tab.key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {showForm && (
          <div className="p-5 rounded-2xl bg-card border border-border space-y-4">
            <h2 className="text-lg font-semibold text-foreground">
              {editing ? "Edit Period" : "New Period"}
            </h2>

            {error && (
              <div className="p-3 rounded-lg bg-red-500/10 text-red-500 text-sm">
                {error}
              </div>
            )}

            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Period name (e.g. October Salary Cycle)"
              className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1 text-foreground">
                  Start Date
                </label>
                <input
                  type="date"
                  value={form.startDate}
                  onChange={(e) =>
                    setForm({ ...form, startDate: e.target.value })
                  }
                  className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 text-foreground">
                  End Date
                </label>
                <input
                  type="date"
                  value={form.endDate}
                  onChange={(e) =>
                    setForm({ ...form, endDate: e.target.value })
                  }
                  className="w-full px-4 py-2 rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            {!editing && (
              <label className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.setActive}
                  onChange={(e) =>
                    setForm({ ...form, setActive: e.target.checked })
                  }
                  className="accent-primary"
                />
                Set as active period (new expenses go here)
              </label>
            )}

            <div className="flex gap-2">
              <button
                onClick={handleSubmit}
                disabled={creating || updating}
                className="px-4 py-2 rounded-lg bg-primary text-primary-foreground font-medium hover:opacity-90 transition disabled:opacity-50"
              >
                {creating || updating
                  ? "Saving..."
                  : editing
                    ? "Update"
                    : "Create"}
              </button>
              <button
                onClick={resetForm}
                className="px-4 py-2 rounded-lg bg-muted text-foreground font-medium hover:opacity-90 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {isLoading && (
          <p className="text-muted-foreground text-center py-8">Loading...</p>
        )}

        {view === "periods" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sortedPeriods.map((p) => (
              <PeriodCard
                key={p._id}
                period={p}
                onEdit={() => openEdit(p)}
                onDelete={() => handleDelete(p)}
                onActivate={() => handleActivate(p)}
              />
            ))}
          </div>
        ) : (
          <AllPeriodsSummary
            periods={sortedPeriods}
            grandTotal={grandTotal}
            maxTotal={maxTotal}
          />
        )}
      </div>
    </div>
  );
}

function PeriodCard({
  period,
  onEdit,
  onDelete,
  onActivate,
}: {
  period: IPeriodSummary;
  onEdit: () => void;
  onDelete: () => void;
  onActivate: () => void;
}) {
  return (
    <div
      className={`p-4 rounded-2xl bg-card border space-y-3 flex flex-col ${
        period.isActive ? "border-primary/60" : "border-border"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold text-foreground truncate">
            {period.name}
          </h3>
          <p className="text-sm text-primary font-medium">
            {monthYearLabel(period.startDate, period.endDate)}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {formatDateInputValue(period.startDate)} –{" "}
            {formatDateInputValue(period.endDate)}
          </p>
        </div>
        {period.isActive && (
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide px-2 py-1 rounded-full bg-primary text-primary-foreground">
            Active
          </span>
        )}
      </div>

      <div className="flex items-end justify-between gap-2">
        <div>
          <p className="text-[11px] uppercase font-bold text-muted-foreground">
            Total expenses
          </p>
          <p className="text-xl font-bold text-foreground">
            {formatMoney(period.total)}
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          {period.count} transaction{period.count === 1 ? "" : "s"}
        </p>
      </div>

      <div className="flex items-center gap-1 pt-3 border-t border-border flex-wrap">
        {!period.isActive && (
          <button
            onClick={onActivate}
            className="text-xs font-medium px-3 py-1.5 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition"
          >
            Set Active
          </button>
        )}

        {/* 👇 NEW: DOCX export */}
        <PeriodDocxButton periodId={period._id} periodName={period.name} />

        <button
          onClick={onEdit}
          className="text-xs font-medium px-3 py-1.5 rounded-lg text-muted-foreground hover:text-primary hover:bg-muted transition ml-auto"
        >
          Edit
        </button>
        <button
          onClick={onDelete}
          className="text-xs font-medium px-3 py-1.5 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-muted transition"
        >
          Delete
        </button>
      </div>
    </div>
  );
}

function AllPeriodsSummary({
  periods,
  grandTotal,
  maxTotal,
}: {
  periods: IPeriodSummary[];
  grandTotal: number;
  maxTotal: number;
}) {
  if (periods.length === 0) {
    return (
      <p className="text-muted-foreground text-center py-8">No periods yet.</p>
    );
  }

  return (
    <div className="rounded-2xl bg-card border border-border overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[540px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground">
              <th className="px-4 py-3 font-medium">Period</th>
              <th className="px-4 py-3 font-medium">Date range</th>
              <th className="px-4 py-3 font-medium text-right">Expenses</th>
              <th className="px-4 py-3 font-medium text-right">
                Total expenses
              </th>
            </tr>
          </thead>
          <tbody>
            {periods.map((p) => (
              <tr
                key={p._id}
                className="border-b border-border last:border-b-0"
              >
                <td className="px-4 py-3">
                  <span className="font-medium text-foreground">{p.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {monthYearLabel(p.startDate, p.endDate)}
                    {p.isActive ? " · Active" : ""}
                  </span>
                </td>
                <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                  {formatDateInputValue(p.startDate)} –{" "}
                  {formatDateInputValue(p.endDate)}
                </td>
                <td className="px-4 py-3 text-right text-muted-foreground">
                  {p.count}
                </td>
                <td className="px-4 py-3 text-right">
                  <span className="font-semibold text-foreground">
                    {formatMoney(p.total)}
                  </span>
                  {maxTotal > 0 && (
                    <span className="block mt-1 ml-auto h-1.5 w-24 rounded-full bg-muted overflow-hidden">
                      <span
                        className="block h-full rounded-full bg-primary"
                        style={{
                          width: `${Math.round((p.total / maxTotal) * 100)}%`,
                        }}
                      />
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-muted/50">
              <td
                className="px-4 py-3 font-semibold text-foreground"
                colSpan={2}
              >
                All periods ({periods.length})
              </td>
              <td className="px-4 py-3 text-right font-medium text-foreground">
                {periods.reduce((sum, p) => sum + p.count, 0)}
              </td>
              <td className="px-4 py-3 text-right font-bold text-foreground">
                {formatMoney(grandTotal)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
