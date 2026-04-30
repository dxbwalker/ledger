import Anthropic from "@anthropic-ai/sdk";
import { randomUUID } from "crypto";
import { DecisionCard, Invoice, RuleSignals } from "@/lib/types";
import { DECIDE_SYSTEM } from "./prompts";
import { agentTools } from "./tools";
import { evaluate } from "@/lib/policy/evaluate";
import { getPaymentHistory } from "@/lib/bank/mock";
import { lookup as chLookup } from "@/lib/companies-house/mock";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function decideInvoice(
  invoice: Invoice,
  onEvent?: (event: AgentEvent) => void
): Promise<DecisionCard> {
  const emit = (e: AgentEvent) => onEvent?.(e);

  emit({ type: "thinking", text: `Starting analysis of invoice from ${invoice.vendorName} for £${invoice.amount}` });

  const messages: Anthropic.MessageParam[] = [
    {
      role: "user",
      content: `Analyse this invoice and determine what action to take:

Vendor: ${invoice.vendorName}
Domain: ${invoice.vendorDomain}
Amount: ${invoice.amount} ${invoice.currency}
Description: ${invoice.description}
Due: ${invoice.dueDate}
${invoice.iban ? `IBAN: ${invoice.iban}` : ""}

Use all available tools to gather ground truth, then provide your analysis as JSON:
{
  "reasoning": "2-3 sentence analysis",
  "confidence": 0.0-1.0,
  "key_signals": ["signal1", "signal2"]
}`,
    },
  ];

  // Tool call loop (Opus)
  let specterSignals: DecisionCard["signals"]["specter"] = { found: false };
  let historySignals: DecisionCard["signals"]["history"] = { paymentsLast90d: 0 };
  let chSignals: DecisionCard["signals"]["companiesHouse"] = { registered: false };
  let reasoning = "";
  let confidence = 0.7;

  let iterations = 0;
  while (iterations < 6) {
    iterations++;
    const response = await client.messages.create({
      model: "claude-opus-4-7",
      max_tokens: 1024,
      system: DECIDE_SYSTEM,
      tools: agentTools,
      messages,
    });

    messages.push({ role: "assistant", content: response.content });

    if (response.stop_reason === "end_turn") {
      const textBlock = response.content.find((b) => b.type === "text");
      if (textBlock && textBlock.type === "text") {
        const jsonMatch = textBlock.text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          reasoning = parsed.reasoning ?? reasoning;
          confidence = parsed.confidence ?? confidence;
        }
        emit({ type: "thinking", text: textBlock.text });
      }
      break;
    }

    if (response.stop_reason === "tool_use") {
      const toolResults: Anthropic.ToolResultBlockParam[] = [];

      for (const block of response.content) {
        if (block.type !== "tool_use") continue;
        emit({ type: "tool_call", tool: block.name, input: block.input as Record<string, string> });

        let result: unknown;

        if (block.name === "specter_lookup") {
          const domain = (block.input as { domain: string }).domain;
          // Use cached fixture data or real Specter API
          result = await fetchSpecterForAgent(domain);
          const sr = result as Record<string, unknown>;
          specterSignals = {
            found: Boolean(sr.found),
            companyId: sr.companyId as string | undefined,
            headcount: sr.headcount as number | undefined,
            fundingStage: sr.fundingStage as string | undefined,
            growthSignal: sr.growthSignal as "strong" | "neutral" | "declining" | undefined,
            domainAgeDays: sr.domainAgeDays as number | undefined,
          };
          emit({ type: "signal", label: "Specter", value: sr.found ? `✓ Found: ${sr.name}` : "✗ No record" });
        } else if (block.name === "get_payment_history") {
          const domain = (block.input as { vendor_domain: string }).vendor_domain;
          const history = getPaymentHistory(domain);
          result = history;
          historySignals = {
            paymentsLast90d: history.paymentsLast90d,
            typicalAmount: history.typicalAmount,
            amountDeviation: history.typicalAmount && history.typicalAmount > 0
              ? Math.round((invoice.amount / history.typicalAmount) * 10) / 10
              : undefined,
          };
          emit({ type: "signal", label: "Payment history", value: `${history.paymentsLast90d} payments in 90d` });
        } else if (block.name === "companies_house_lookup") {
          const name = (block.input as { vendor_name: string }).vendor_name;
          const ch = chLookup(name);
          result = ch;
          chSignals = {
            registered: ch.registered,
            registeredDate: ch.registeredDate,
            bankDetailsMatch: ch.bankDetailsMatch,
          };
          emit({ type: "signal", label: "Companies House", value: ch.registered ? `✓ Registered ${ch.registeredDate}` : "✗ Not registered" });
        }

        toolResults.push({
          type: "tool_result",
          tool_use_id: block.id,
          content: JSON.stringify(result),
        });
      }

      messages.push({ role: "user", content: toolResults });
    }
  }

  // Compute amount deviation
  if (historySignals.typicalAmount && historySignals.typicalAmount > 0) {
    historySignals.amountDeviation =
      Math.round((invoice.amount / historySignals.typicalAmount) * 10) / 10;
  }

  const signals: RuleSignals = {
    amount: invoice.amount,
    amountDeviation: historySignals.amountDeviation,
    specter: specterSignals,
    history: historySignals,
    companiesHouse: chSignals,
  };

  const { action, ruleId, ruleName } = evaluate(signals);
  emit({ type: "decision", action, ruleId });

  return {
    id: randomUUID(),
    invoiceId: invoice.id,
    action,
    ruleId,
    ruleName,
    confidence,
    reasoning: reasoning || `Agent evaluated ${invoice.vendorName} invoice of £${invoice.amount}.`,
    signals: {
      specter: specterSignals,
      history: historySignals,
      companiesHouse: chSignals,
    },
    modelUsed: "opus-4-7",
    timestamp: new Date().toISOString(),
  };
}

// Specter lookup — uses fixture cache if available, falls back to real API
async function fetchSpecterForAgent(domain: string): Promise<Record<string, unknown>> {
  // Load fixture cache for deterministic demo
  const CACHE: Record<string, Record<string, unknown>> = {
    "linear.app": { found: true, name: "Linear", companyId: "linear-001", headcount: 90, fundingStage: "Series C", growthSignal: "strong", domainAgeDays: 2100 },
    "notion.so": { found: true, name: "Notion", companyId: "notion-001", headcount: 500, fundingStage: "Series C", growthSignal: "strong", domainAgeDays: 3650 },
    "aws.amazon.com": { found: true, name: "Amazon Web Services", companyId: "aws-001", headcount: 50000, fundingStage: "Public", growthSignal: "strong", domainAgeDays: 9000 },
    "stripe.com": { found: true, name: "Stripe", companyId: "stripe-001", headcount: 8000, fundingStage: "Pre-IPO", growthSignal: "strong", domainAgeDays: 5000 },
    "anthropic.com": { found: true, name: "Anthropic", companyId: "anthropic-001", headcount: 700, fundingStage: "Series E", growthSignal: "strong", domainAgeDays: 1200 },
    "vercel.com": { found: true, name: "Vercel", companyId: "vercel-001", headcount: 300, fundingStage: "Series C", growthSignal: "strong", domainAgeDays: 2800 },
    "slack.com": { found: true, name: "Slack", companyId: "slack-001", headcount: 2500, fundingStage: "Public", growthSignal: "neutral", domainAgeDays: 5500 },
    // Fraud/review fixtures
    "techsolutions.co.uk": { found: false, domainAgeDays: 10 },
    "acmecorp.io": { found: true, name: "Acme Corp", companyId: "acme-001", headcount: 12, fundingStage: "Seed", growthSignal: "declining", domainAgeDays: 900 },
    "portfolio-co.com": { found: true, name: "Portfolio Co", companyId: "portfolio-001", headcount: 25, fundingStage: "Series A", growthSignal: "neutral", domainAgeDays: 730 },
    "unknown-vendor.io": { found: false, domainAgeDays: 5 },
  };

  if (CACHE[domain]) return CACHE[domain];

  // Try real Specter API
  try {
    const res = await fetch(`/api/specter/lookup?domain=${encodeURIComponent(domain)}`);
    if (res.ok) {
      const data = await res.json();
      return { found: Boolean(data?.id), ...data };
    }
  } catch { /* fall through */ }

  return { found: false };
}

export type AgentEvent =
  | { type: "thinking"; text: string }
  | { type: "tool_call"; tool: string; input: Record<string, string> }
  | { type: "signal"; label: string; value: string }
  | { type: "decision"; action: string; ruleId: string };
