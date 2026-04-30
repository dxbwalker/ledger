"use client";

import { useEffect, useState } from "react";
import { DecisionCard } from "@/lib/types";

export default function ReviewPage() {
  const [cards, setCards] = useState<DecisionCard[]>([]);
  const [approved, setApproved] = useState<Set<string>>(new Set());

  useEffect(() => {
    const load = () =>
      fetch("/api/decisions").then(r => r.json()).then((all: DecisionCard[]) =>
        setCards(all.filter(c => c.action === "BATCH_REVIEW" || c.action === "BLOCK"))
      ).catch(() => {});
    load();
    const iv = setInterval(load, 3000);
    return () => clearInterval(iv);
  }, []);

  const pending = cards.filter(c => !approved.has(c.id));
  const done = cards.filter(c => approved.has(c.id));

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Human Review Queue</h1>
        <span className="text-xs text-zinc-500">{pending.length} pending</span>
      </div>

      {pending.length === 0 && (
        <div className="text-center py-24 text-zinc-600 text-sm">Queue is clear</div>
      )}

      {pending.map(card => (
        <div key={card.id} className={`border rounded-lg p-4 space-y-3 ${card.action === "BLOCK" ? "border-red-500/30 bg-red-500/5" : "border-amber-500/30 bg-amber-500/5"}`}>
          <div className="flex items-center justify-between">
            <span className={`text-sm font-semibold ${card.action === "BLOCK" ? "text-red-400" : "text-amber-400"}`}>
              {card.action === "BLOCK" ? "⛔ BLOCKED" : "⚠ REVIEW REQUIRED"} · {card.ruleId}
            </span>
          </div>
          <div className="text-xs text-zinc-300 leading-relaxed">{card.reasoning}</div>
          <div className="text-xs text-zinc-500 space-y-1">
            {card.signals.specter.domainAgeDays !== undefined && (
              <div>Domain age: <span className={card.signals.specter.domainAgeDays < 30 ? "text-red-400" : "text-zinc-300"}>{card.signals.specter.domainAgeDays} days</span></div>
            )}
            {card.signals.history.amountDeviation !== undefined && (
              <div>Amount vs typical: <span className="text-zinc-300">{card.signals.history.amountDeviation}×</span></div>
            )}
            {card.signals.companiesHouse.bankDetailsMatch === false && (
              <div className="text-red-400">⚠ Bank details mismatch vs Companies House</div>
            )}
          </div>
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => setApproved(s => new Set([...s, card.id]))}
              className="px-3 py-1.5 text-xs rounded border border-zinc-700 text-zinc-300 hover:border-zinc-500 transition-colors"
            >
              Dismiss
            </button>
            {card.action !== "BLOCK" && (
              <button
                onClick={() => setApproved(s => new Set([...s, card.id]))}
                className="px-3 py-1.5 text-xs rounded bg-emerald-600 text-white hover:bg-emerald-500 transition-colors"
              >
                Approve Payment
              </button>
            )}
          </div>
        </div>
      ))}

      {done.length > 0 && (
        <div className="border-t border-zinc-800 pt-4">
          <p className="text-xs text-zinc-600 mb-3">Resolved</p>
          {done.map(card => (
            <div key={card.id} className="text-xs text-zinc-600 py-1">
              ✓ {card.ruleId} — {card.reasoning.slice(0, 60)}…
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
