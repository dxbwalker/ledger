"use client";

import { useEffect, useState } from "react";
import { DecisionCard } from "@/lib/types";
import { Badge } from "@/components/ui/badge";

export default function DecisionsPage() {
  const [cards, setCards] = useState<DecisionCard[]>([]);

  useEffect(() => {
    fetch("/api/decisions").then(r => r.json()).then(setCards).catch(() => {});
    const iv = setInterval(() => {
      fetch("/api/decisions").then(r => r.json()).then(setCards).catch(() => {});
    }, 3000);
    return () => clearInterval(iv);
  }, []);

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-4">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-lg font-semibold">Decision Log</h1>
        <Badge variant="outline" className="text-zinc-500">{cards.length} decisions</Badge>
      </div>

      {cards.length === 0 && (
        <div className="text-center py-24 text-zinc-600 text-sm">
          No decisions yet — fire an invoice from the Inbox
        </div>
      )}

      {cards.map(card => (
        <div key={card.id} className="border border-zinc-800 rounded-lg p-4 space-y-3 bg-zinc-900/40">
          <div className="flex items-start justify-between gap-4">
            <div>
              <ActionBadge action={card.action} />
              <div className="text-xs text-zinc-500 mt-1">{card.ruleId} · {card.ruleName}</div>
            </div>
            <div className="text-right">
              <div className="text-xs text-zinc-400">{Math.round(card.confidence * 100)}% confidence</div>
              <div className="text-xs text-zinc-600">{card.modelUsed}</div>
            </div>
          </div>
          <div className="text-xs text-zinc-400 leading-relaxed">{card.reasoning}</div>
          <div className="flex items-center gap-3 text-xs text-zinc-600 pt-1 border-t border-zinc-800">
            <span>Specter: <span className={card.signals.specter.found ? "text-emerald-400" : "text-red-400"}>{card.signals.specter.found ? "found" : "not found"}</span></span>
            <span>Payments: <span className="text-zinc-400">{card.signals.history.paymentsLast90d}/90d</span></span>
            <span className="ml-auto">{new Date(card.timestamp).toLocaleTimeString()}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function ActionBadge({ action }: { action: string }) {
  const map: Record<string, string> = {
    AUTO_PAY: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    BATCH_REVIEW: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    BLOCK: "bg-red-500/10 text-red-400 border-red-500/20",
  };
  return (
    <span className={`inline-block px-2 py-0.5 rounded border text-xs font-semibold ${map[action] ?? ""}`}>
      {action.replace("_", " ")}
    </span>
  );
}
