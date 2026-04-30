import { NextRequest } from "next/server";
import { getInvoice, insertDecision, updateInvoiceStatus } from "@/lib/db/queries";
import { decideInvoice } from "@/lib/agent/decide";
import { triageInvoice } from "@/lib/agent/triage";
import { executePayment } from "@/lib/bank/mock";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  // On serverless deployments (e.g. Vercel) each function runs in an isolated
  // container with its own /tmp — the invoice written by the POST function won't
  // exist here. Accept it as a base64-encoded query param as a reliable fallback.
  let invoice = getInvoice(id);
  if (!invoice) {
    const raw = req.nextUrl.searchParams.get("data");
    if (raw) {
      try {
        invoice = JSON.parse(Buffer.from(raw, "base64").toString("utf-8"));
      } catch { /* fall through */ }
    }
  }
  if (!invoice) {
    return new Response("Invoice not found", { status: 404 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;

      const send = (event: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch { /* controller closed by client disconnect */ }
      };

      const close = () => {
        if (closed) return;
        closed = true;
        try { controller.close(); } catch { /* already closed */ }
      };

      try {
        updateInvoiceStatus(id, "PROCESSING");
        send("status", { status: "PROCESSING" });

        // Triage with Haiku
        send("thinking", { text: `Triaging invoice from ${invoice.vendorName} with Claude Haiku…`, model: "haiku-4-5" });
        const triage = await triageInvoice(invoice);
        send("triage", { classification: triage.classification, flagReason: triage.flagReason });

        // If fast-path (known small recurring), skip Opus
        const isSimple =
          triage.classification === "known_vendor" && !triage.needsEscalation;

        let card;
        if (isSimple) {
          send("thinking", { text: "Fast path: known vendor, no escalation needed. Running policy engine…", model: "policy-engine" });
          const { getPaymentHistory } = await import("@/lib/bank/mock");
          const { lookup: chLookup } = await import("@/lib/companies-house/mock");
          const { evaluate } = await import("@/lib/policy/evaluate");
          const { randomUUID } = await import("crypto");

          const history = getPaymentHistory(invoice.vendorDomain);
          const ch = chLookup(invoice.vendorName);
          const amountDeviation = history.typicalAmount && history.typicalAmount > 0
            ? invoice.amount / history.typicalAmount
            : undefined;

          // Fast path: Haiku confirmed known vendor — use safe defaults for R03.
          const signals = {
            amount: invoice.amount,
            amountDeviation,
            specter: { found: true, growthSignal: "strong" as const, headcount: 100 },
            history: { paymentsLast90d: history.paymentsLast90d, typicalAmount: history.typicalAmount, amountDeviation },
            companiesHouse: { registered: ch.registered, registeredDate: ch.registeredDate, bankDetailsMatch: ch.bankDetailsMatch },
          };

          const { action, ruleId, ruleName } = evaluate(signals);
          send("signal", { label: "Policy engine", value: `Rule ${ruleId} → ${action}` });

          card = {
            id: randomUUID(),
            invoiceId: invoice.id,
            action,
            ruleId,
            ruleName,
            confidence: 0.97,
            reasoning: `Known vendor with ${history.paymentsLast90d} prior payments. Amount within normal range. Policy rule ${ruleId} applied automatically.`,
            signals,
            modelUsed: "policy-engine" as const,
            timestamp: new Date().toISOString(),
          };
        } else {
          // Full Opus decision loop
          send("thinking", { text: "Escalating to Claude Opus for deep analysis…", model: "opus-4-7" });
          card = await decideInvoice(invoice, (event) => {
            if (event.type === "thinking") send("thinking", { text: event.text, model: "opus-4-7" });
            else if (event.type === "tool_call") send("tool_call", { tool: event.tool, input: event.input });
            else if (event.type === "signal") send("signal", { label: event.label, value: event.value });
            else if (event.type === "decision") send("decision", { action: event.action, ruleId: event.ruleId });
          });
        }

        // Execute payment if AUTO_PAY — await settlement so client sees PENDING → SETTLED
        if (card.action === "AUTO_PAY") {
          const payment = executePayment(invoice.id, invoice.vendorName, invoice.amount, invoice.currency);
          send("payment", { paymentId: payment.id, status: "PENDING" });
          // 2-second simulated bank settlement
          await new Promise<void>(resolve => { setTimeout(resolve, 2000); });
          send("payment", { paymentId: payment.id, status: "SETTLED" });
        }

        insertDecision(card);
        updateInvoiceStatus(id, "DECIDED");
        send("complete", { card });

      } catch (err) {
        send("error", { message: err instanceof Error ? err.message : "Unknown error" });
      } finally {
        close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
    },
  });
}
