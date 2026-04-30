import { NextRequest, NextResponse } from "next/server";
import { getPaymentHistory } from "@/lib/bank/mock";

export async function GET(req: NextRequest) {
  const domain = req.nextUrl.searchParams.get("domain") ?? "";
  return NextResponse.json(getPaymentHistory(domain));
}
