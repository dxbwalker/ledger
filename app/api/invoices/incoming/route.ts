import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { insertInvoice } from "@/lib/db/queries";
import { Invoice } from "@/lib/types";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const invoice: Invoice = {
    id: body.id ?? randomUUID(),
    vendorName: body.vendorName,
    vendorDomain: body.vendorDomain,
    amount: Number(body.amount),
    currency: body.currency ?? "GBP",
    dueDate: body.dueDate ?? new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
    iban: body.iban,
    sortCode: body.sortCode,
    accountNumber: body.accountNumber,
    description: body.description ?? "",
    receivedAt: new Date().toISOString(),
    status: "PENDING",
    fixtureName: body.fixtureName,
  };
  insertInvoice(invoice);
  return NextResponse.json({ id: invoice.id, status: "PENDING" }, { status: 201 });
}

export async function GET() {
  const { listInvoices } = await import("@/lib/db/queries");
  return NextResponse.json(listInvoices());
}
