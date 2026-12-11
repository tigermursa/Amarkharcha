// src/app/api/savings/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import clientPromise from "@/lib/mongodb";
import { ObjectId, type Db } from "mongodb";
import { invalidIdResponse, isValidObjectId } from "@/lib/api-security";

type SavingsType = "saving" | "expense";

// Available balance if `excludeId`'s current effect were removed.
async function balanceWithout(
  db: Db,
  userId: string,
  excludeId: string,
): Promise<number> {
  const records = await db
    .collection("savings")
    .find({ userId, _id: { $ne: new ObjectId(excludeId) } })
    .toArray();
  let balance = 0;
  for (const r of records) {
    const amount = r.amount as number;
    balance += r.type === "saving" ? amount : -amount;
  }
  return balance;
}

// PUT: partial update. The resulting balance must never go negative:
// an expense (new or increased) may not exceed balance-without-this-record.
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    if (!isValidObjectId(id)) return invalidIdResponse();

    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    let proposedType: SavingsType | undefined;
    let proposedAmount: number | undefined;

    if (body.type !== undefined) {
      if (body.type !== "saving" && body.type !== "expense") {
        return NextResponse.json({ error: "Invalid type" }, { status: 400 });
      }
      proposedType = body.type;
      updates.type = body.type;
    }
    if (body.title !== undefined) {
      if (typeof body.title !== "string" || !body.title.trim()) {
        return NextResponse.json(
          { error: "Title cannot be empty" },
          { status: 400 },
        );
      }
      updates.title = body.title.trim();
    }
    if (body.amount !== undefined) {
      const amt = Number(body.amount);
      if (!Number.isFinite(amt) || amt <= 0) {
        return NextResponse.json(
          { error: "Amount must be a positive number" },
          { status: 400 },
        );
      }
      proposedAmount = amt;
      updates.amount = amt;
    }
    if (body.description !== undefined) {
      updates.description =
        typeof body.description === "string" ? body.description.trim() : "";
    }
    if (body.date !== undefined) {
      if (!body.date || Number.isNaN(new Date(body.date).getTime())) {
        return NextResponse.json(
          { error: "Valid date is required" },
          { status: 400 },
        );
      }
      updates.date = new Date(body.date);
    }

    const client = await clientPromise;
    const db = client.db();
    const userId = session.user.id;

    const existing = await db.collection("savings").findOne({
      _id: new ObjectId(id),
      userId,
    });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const finalType = proposedType ?? (existing.type as SavingsType);
    const finalAmount = proposedAmount ?? (existing.amount as number);
    if (finalType === "expense") {
      const available = await balanceWithout(db, userId, id);
      if (finalAmount > available) {
        return NextResponse.json(
          { error: "Insufficient savings balance" },
          { status: 400 },
        );
      }
    }

    const result = await db
      .collection("savings")
      .updateOne({ _id: new ObjectId(id), userId }, { $set: updates });

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating savings record:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}

// DELETE: removing a saving must not drive the balance negative
// (i.e. expenses already funded by it have to go first).
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    if (!isValidObjectId(id)) return invalidIdResponse();

    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const client = await clientPromise;
    const db = client.db();
    const userId = session.user.id;

    const existing = await db.collection("savings").findOne({
      _id: new ObjectId(id),
      userId,
    });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    if (existing.type === "saving") {
      const balanceWithoutThis = await balanceWithout(db, userId, id);
      if (balanceWithoutThis < 0) {
        return NextResponse.json(
          {
            error:
              "Cannot delete: expenses funded by this saving would exceed the remaining balance",
          },
          { status: 400 },
        );
      }
    }

    const result = await db
      .collection("savings")
      .deleteOne({ _id: new ObjectId(id), userId });
    if (result.deletedCount === 0) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting savings record:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}
