// src/app/settings/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FaCheck, FaPalette } from "react-icons/fa";
import { useSession } from "@/lib/auth-client";
import { useAccentTheme } from "../providers/AccentThemeProvider";
import {
  ACCENT_PRESETS,
  normalizeHex,
  presetNameFor,
} from "@/lib/theme-accent";

export default function SettingsPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const { accent, setAccent } = useAccentTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!isPending && !session) router.push("/login");
  }, [isPending, session, router]);

  if (isPending || !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground text-sm">Loading...</p>
      </div>
    );
  }

  const presetName = presetNameFor(accent);

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            Settings
          </h1>
          <p className="text-muted-foreground text-sm">
            Manage your preferences
          </p>
        </div>

        {/* Appearance / Theme */}
        <section className="p-5 md:p-6 rounded-2xl bg-card border border-border space-y-5">
          <div className="flex items-center gap-2">
            <FaPalette className="text-primary" />
            <h2 className="text-lg font-semibold text-foreground">
              Appearance / Theme
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">
              Current color:
            </span>
            <span
              className="inline-block w-5 h-5 rounded-md border border-border"
              style={{ backgroundColor: accent }}
              aria-hidden
            />
            <span className="text-sm font-medium text-foreground">
              {presetName ?? "Custom"}
            </span>
            <code className="text-xs text-muted-foreground uppercase">
              {mounted ? accent : ""}
            </code>
            <span className="text-[11px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-primary text-primary-foreground">
              Selected
            </span>
          </div>

          <div>
            <p className="text-sm font-medium text-foreground mb-3">
              Choose a palette
            </p>
            <div className="flex flex-wrap gap-3">
              {ACCENT_PRESETS.map((preset) => {
                const selected =
                  mounted &&
                  normalizeHex(accent) === normalizeHex(preset.value);
                return (
                  <button
                    key={preset.value}
                    onClick={() => setAccent(preset.value)}
                    title={preset.name}
                    aria-label={`${preset.name} theme`}
                    aria-pressed={selected}
                    className={`relative w-12 h-12 rounded-full transition active:scale-95 ${
                      selected
                        ? "ring-2 ring-primary ring-offset-2 ring-offset-card scale-105"
                        : "hover:scale-105 ring-1 ring-black/10"
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${preset.value}, ${preset.value}cc)`,
                    }}
                  >
                    {selected && (
                      <FaCheck className="absolute inset-0 m-auto text-white text-sm drop-shadow" />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2">
              {ACCENT_PRESETS.map((preset) => (
                <span
                  key={preset.value}
                  className={`text-xs ${
                    mounted &&
                    normalizeHex(accent) === normalizeHex(preset.value)
                      ? "font-semibold text-primary"
                      : "text-muted-foreground"
                  }`}
                >
                  {preset.name}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="custom-accent"
              className="text-sm font-medium text-foreground"
            >
              Custom color
            </label>
            <input
              id="custom-accent"
              type="color"
              value={normalizeHex(accent)}
              onChange={(e) => setAccent(e.target.value)}
              className="w-12 h-10 rounded-lg border border-border bg-background cursor-pointer p-0.5"
            />
            <span className="text-xs text-muted-foreground">
              Pick any color — the whole app updates instantly and stays
              selected after refresh. Light/dark mode (navbar toggle) is kept;
              shades adapt automatically.
            </span>
          </div>

          {/* Live preview — uses the same global tokens as the real app */}
          <div>
            <p className="text-sm font-medium text-foreground mb-3">Preview</p>
            <div className="rounded-2xl border border-border overflow-hidden">
              <div
                className="px-4 py-3 flex items-center justify-between text-white"
                style={{
                  background:
                    "linear-gradient(120deg, var(--gradient-from), var(--gradient-via), var(--gradient-to))",
                }}
              >
                <span className="font-bold text-sm">Amar Kharcha</span>
                <span className="text-xs bg-white/20 px-2 py-1 rounded-full">
                  ₹ 12,450 balance
                </span>
              </div>
              <div className="p-4 bg-card space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-foreground">
                    Total expense
                  </p>
                  <p className="text-sm font-bold text-primary">৳8,200</p>
                </div>
                <input
                  readOnly
                  value="Expense title…"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-background text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <div className="flex gap-2">
                  <button className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium">
                    Primary button
                  </button>
                  <button
                    className="px-4 py-2 rounded-lg text-sm font-medium text-primary border border-primary/40"
                    style={{
                      background:
                        "linear-gradient(120deg, color-mix(in srgb, var(--gradient-from) 18%, transparent), color-mix(in srgb, var(--gradient-to) 18%, transparent))",
                    }}
                  >
                    Gradient button
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
