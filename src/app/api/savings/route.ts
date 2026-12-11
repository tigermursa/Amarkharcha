// src/app/api/savings/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";

// GET: all savings transactions (newest date first) + summary totals.
// Totals are summed from the same records returned, so they always agree.
export async function GET(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const client = await clientPromise;
    const db = client.db();

    const transactions = await db
      .collection("savings")
      .find({ userId: session.user.id })
      .sort({ date: -1, createdAt: -1 })
      .toArray();

    let totalSavings = 0;
    let totalSpent = 0;
    for (const t of transactions) {
      if (t.type === "saving") totalSavings += t.amount as number;
      else totalSpent += t.amount as number;
    }

    return NextResponse.json({
      transactions: transactions.map((t) => ({
        ...t,
        _id: t._id.toString(),
      })),
      totalSavings,
      totalSpent,
      balance: totalSavings - totalSpent,
    });
  } catch (error) {
    console.error("Error fetching savings:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}

// POST: add a saving or an expense-from-savings record.
// An expense may not exceed the current available balance.
export async function POST(request: NextRequest) {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { type, title, amount, description, date } = await request.json();

    if (type !== "saving" && type !== "expense") {
      return NextResponse.json({ error: "Invalid type" }, { status: 400 });
    }
    if (typeof title !== "string" || !title.trim()) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }
    if (!date || Number.isNaN(new Date(date).getTime())) {
      return NextResponse.json(
        { error: "Valid date is required" },
        { status: 400 },
      );
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      return NextResponse.json(
        { error: "Amount must be a positive number" },
        { status: 400 },
      );
    }

    const client = await clientPromise;
    const db = client.db();
    const userId = session.user.id;

    if (type === "expense") {
      const [savingAgg, expenseAgg] = await Promise.all([
        db
          .collection("savings")
          .aggregate([
            { $match: { userId, type: "saving" } },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ])
          .toArray(),
        db
          .collection("savings")
          .aggregate([
            { $match: { userId, type: "expense" } },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ])
          .toArray(),
      ]);
      const balance = (savingAgg[0]?.total || 0) - (expenseAgg[0]?.total || 0);
      if (amt > balance) {
        return NextResponse.json(
          { error: "Insufficient savings balance" },
          { status: 400 },
        );
      }
    }

    const now = new Date();
    const record = {
      userId,
      type,
      title: title.trim(),
      amount: amt,
      description: typeof description === "string" ? description.trim() : "",
      date: new Date(date),
      createdAt: now,
      updatedAt: now,
    };

    const result = await db.collection("savings").insertOne(record);
    return NextResponse.json(
      { ...record, _id: result.insertedId.toString() },
      { status: 201 },
    );
  } catch (error) {
    console.error("Error creating savings record:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
