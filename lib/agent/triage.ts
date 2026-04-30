import Anthropic from "@anthropic-ai/sdk";
import { Invoice } from "@/lib/types";
import { TRIAGE_SYSTEM, TRIAGE_SCHEMA } from "./prompts";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export interface TriageResult {
  classification: "known_vendor" | "new_vendor" | "suspicious_pattern";
  vendorName: string;
  vendorDomain: string;
  amount: number;
  currency: string;
  dueDate: string;
  needsEscalation: boolean;
  flagReason: string | null;
}

export async function triageInvoice(invoice: Partial<Invoice> & { rawText?: string }): Promise<TriageResult> {
  const prompt = `Invoice to classify:
Vendor: ${invoice.vendorName ?? "Unknown"}
Domain: ${invoice.vendorDomain ?? "Unknown"}
Amount: ${invoice.amount} ${invoice.currency ?? "GBP"}
Description: ${invoice.description ?? ""}
Due: ${invoice.dueDate ?? ""}
${invoice.iban ? `IBAN: ${invoice.iban}` : ""}

Respond with JSON matching this schema: ${JSON.stringify(TRIAGE_SCHEMA, null, 2)}`;

  const msg = await client.messages.create({
    model: "claude-haiku-4-5",
    max_tokens: 512,
    system: TRIAGE_SYSTEM,
    messages: [{ role: "user", content: prompt }],
  });

  const text = msg.content[0].type === "text" ? msg.content[0].text : "{}";
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : {};

  return {
    classification: parsed.classification ?? "new_vendor",
    vendorName: parsed.vendor_name ?? invoice.vendorName ?? "",
    vendorDomain: parsed.vendor_domain ?? invoice.vendorDomain ?? "",
    amount: parsed.amount ?? invoice.amount ?? 0,
    currency: parsed.currency ?? invoice.currency ?? "GBP",
    dueDate: parsed.due_date ?? invoice.dueDate ?? "",
    needsEscalation: parsed.needs_escalation ?? true,
    flagReason: parsed.flag_reason ?? null,
  };
}
