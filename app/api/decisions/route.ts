import { NextResponse } from "next/server";
import { listDecisions } from "@/lib/db/queries";

export async function GET() {
  return NextResponse.json(listDecisions());
}
