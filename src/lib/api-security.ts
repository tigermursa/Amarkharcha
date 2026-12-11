// src/lib/api-security.ts
//
// Shared input-hardening helpers for Route Handlers. Handlers still verify
// the session server-side and scope every query by `userId`; these helpers
// cover the remaining input-validation concerns in one place.
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";

/** Escape user input before embedding it in a MongoDB $regex pattern. */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function isValidObjectId(value: unknown): value is string {
  return typeof value === "string" && ObjectId.isValid(value);
}

export function invalidIdResponse(field = "id") {
  return NextResponse.json({ error: `Invalid ${field}` }, { status: 400 });
}

/**
 * Parse a bounded integer query param. Falls back to `fallback` for
 * missing/non-numeric values and clamps to [min, max] — prevents NaN
 * pagination math and unbounded report ranges (CPU/memory exhaustion).
 */
export function parseBoundedInt(
  raw: string | null,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed = Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}
