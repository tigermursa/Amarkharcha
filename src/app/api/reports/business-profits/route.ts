// src/app/api/reports/business-profits/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";

// GET: every profit record (all time, newest month first) with company names
// plus all-time totals. Totals are summed from the same collections the
// /business summary uses (businesses.amount, profits.amount), so the report
// and the page always agree.
export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const client = await clientPromise;
    const db = client.db();
    const userId = session.user.id;

    const [businesses, profits] = await Promise.all([
      db.collection("businesses").find({ userId }).toArray(),
      db
        .collection("profits")
        .find({ userId })
        .sort({ month: -1, createdAt: -1 })
        .toArray(),
    ]);

    const companyById = new Map(
      businesses.map((b) => [b._id.toString(), b.name as string]),
    );

    return NextResponse.json({
      profits: profits.map((p) => ({
        _id: p._id.toString(),
        month: p.month as string,
        company: companyById.get(p.businessId as string) || "Unknown business",
        amount: p.amount as number,
      })),
      totalInvestment: businesses.reduce(
        (sum, b) => sum + (b.amount as number),
        0,
      ),
      totalProfit: profits.reduce((sum, p) => sum + (p.amount as number), 0),
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error fetching business profit report:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
