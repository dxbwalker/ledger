#!/usr/bin/env tsx
/**
 * Eval harness — replays all 12 fixtures through the live agent endpoint.
 * Usage: npm run evals
 * Requires the dev server to be running on localhost:3000.
 */

import { readFileSync, readdirSync } from "fs";
import { join } from "path";

const BASE_URL = process.env.EVAL_BASE_URL ?? "http://localhost:3000";
const FIXTURES_DIR = join(__dirname, "fixtures");

interface Fixture {
  id: string;
  vendorName: string;
  vendorDomain: string;
  amount: number;
  currency: string;
  dueDate: string;
  description?: string;
  iban?: string;
  sortCode?: string;
  accountNumber?: string;
  fixtureName: string;
  expectedAction: "AUTO_PAY" | "BATCH_REVIEW" | "BLOCK";
  expectedRuleId: string;
}

interface EvalResult {
  fixture: string;
  expectedAction: string;
  expectedRuleId: string;
  actualAction: string;
  actualRuleId: string;
  pass: boolean;
  ruleMatch: boolean;
  durationMs: number;
  error?: string;
}

async function runFixture(fixture: Fixture): Promise<EvalResult> {
  const start = Date.now();

  try {
    // 1. Ingest invoice
    const ingestRes = await fetch(`${BASE_URL}/api/invoices/incoming`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vendorName: fixture.vendorName,
        vendorDomain: fixture.vendorDomain,
        amount: fixture.amount,
        currency: fixture.currency,
        dueDate: fixture.dueDate,
        description: fixture.description,
        iban: fixture.iban,
        sortCode: fixture.sortCode,
        accountNumber: fixture.accountNumber,
        fixtureName: fixture.fixtureName,
      }),
    });

    if (!ingestRes.ok) {
      throw new Error(`Ingest failed: ${ingestRes.status} ${await ingestRes.text()}`);
    }

    const { id } = await ingestRes.json();

    // 2. Stream agent and capture final decision card
    let card: { action: string; ruleId: string } | null = null;

    const streamRes = await fetch(`${BASE_URL}/api/agent/stream/${id}`);
    if (!streamRes.ok || !streamRes.body) {
      throw new Error(`Stream failed: ${streamRes.status}`);
    }

    const reader = streamRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (line.startsWith("event: complete")) {
          // next data line has the card
        } else if (line.startsWith("data: ") && card === null) {
          try {
            const parsed = JSON.parse(line.slice(6));
            if (parsed.card) {
              card = { action: parsed.card.action, ruleId: parsed.card.ruleId };
            }
          } catch { /* not JSON */ }
        }
      }
    }

    if (!card) throw new Error("No decision card received");

    return {
      fixture: fixture.fixtureName,
      expectedAction: fixture.expectedAction,
      expectedRuleId: fixture.expectedRuleId,
      actualAction: card.action,
      actualRuleId: card.ruleId,
      pass: card.action === fixture.expectedAction,
      ruleMatch: card.ruleId === fixture.expectedRuleId,
      durationMs: Date.now() - start,
    };
  } catch (err) {
    return {
      fixture: fixture.fixtureName,
      expectedAction: fixture.expectedAction,
      expectedRuleId: fixture.expectedRuleId,
      actualAction: "ERROR",
      actualRuleId: "ERROR",
      pass: false,
      ruleMatch: false,
      durationMs: Date.now() - start,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function printTable(results: EvalResult[]) {
  const pass = results.filter((r) => r.pass).length;
  const total = results.length;
  const ruleHit = results.filter((r) => r.ruleMatch).length;

  console.log("\n" + "─".repeat(95));
  console.log(
    "FIXTURE".padEnd(26) +
    "EXPECTED".padEnd(16) +
    "ACTUAL".padEnd(16) +
    "RULE".padEnd(10) +
    "MS".padEnd(7) +
    "STATUS"
  );
  console.log("─".repeat(95));

  for (const r of results) {
    const status = r.error
      ? `\x1b[31mERROR: ${r.error.slice(0, 40)}\x1b[0m`
      : r.pass
      ? `\x1b[32m✓ PASS\x1b[0m`
      : `\x1b[31m✗ FAIL (got ${r.actualAction})\x1b[0m`;

    const ruleStatus = r.ruleMatch ? "\x1b[32m✓\x1b[0m" : "\x1b[33m~\x1b[0m";

    console.log(
      r.fixture.padEnd(26) +
      r.expectedAction.padEnd(16) +
      r.actualAction.padEnd(16) +
      ruleStatus.padEnd(17) +
      String(r.durationMs).padEnd(7) +
      status
    );
  }

  console.log("─".repeat(95));
  console.log(
    `\nResult: ${pass}/${total} passed  |  Rule match: ${ruleHit}/${total}  |  ` +
    `Precision: ${Math.round((pass / total) * 100)}%\n`
  );

  if (pass < total) process.exit(1);
}

async function main() {
  const files = readdirSync(FIXTURES_DIR)
    .filter((f) => f.endsWith(".json"))
    .sort();

  console.log(`\nRunning ${files.length} eval fixtures against ${BASE_URL}…\n`);

  const fixtures = files.map((f) =>
    JSON.parse(readFileSync(join(FIXTURES_DIR, f), "utf-8")) as Fixture
  );

  // Run sequentially to avoid hammering the Anthropic API rate limit
  const results: EvalResult[] = [];
  for (const fixture of fixtures) {
    process.stdout.write(`  ${fixture.fixtureName.padEnd(28)}… `);
    const result = await runFixture(fixture);
    process.stdout.write(result.pass ? "\x1b[32m✓\x1b[0m\n" : `\x1b[31m✗\x1b[0m  (${result.actualAction})\n`);
    results.push(result);
  }

  printTable(results);
}

main().catch((err) => {
  console.error("Eval harness error:", err);
  process.exit(1);
});
