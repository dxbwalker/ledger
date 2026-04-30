import { NextRequest, NextResponse } from "next/server";
import { lookupByDomain } from "@/lib/specter/client";

export async function GET(req: NextRequest) {
  const domain = req.nextUrl.searchParams.get("domain");
  if (!domain) return NextResponse.json({ error: "domain required" }, { status: 400 });
  const result = await lookupByDomain(domain);
  return NextResponse.json(result ?? { found: false });
}
