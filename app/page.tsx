"use client";

import { useState, useEffect, useRef } from "react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Invoice, DecisionCard } from "@/lib/types";

const DEMO_FIXTURES = [
  // AUTO_PAY
  {
    label: "Linear £89",
    tag: "AUTO_PAY",
    color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    data: { vendorName: "Linear", vendorDomain: "linear.app", amount: 89, currency: "GBP", dueDate: "2026-05-15", description: "Linear – Pro Plan monthly subscription", fixtureName: "linear-89" },
  },
  {
    label: "Notion £240",
    tag: "AUTO_PAY",
    color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    data: { vendorName: "Notion", vendorDomain: "notion.so", amount: 240, currency: "GBP", dueDate: "2026-05-15", description: "Notion – Team plan monthly subscription", fixtureName: "notion-240" },
  },
  {
    label: "AWS £450",
    tag: "AUTO_PAY",
    color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    data: { vendorName: "Amazon Web Services", vendorDomain: "aws.amazon.com", amount: 450, currency: "GBP", dueDate: "2026-05-01", description: "AWS – Monthly compute and storage charges", fixtureName: "aws-450" },
  },
  {
    label: "Stripe £125",
    tag: "AUTO_PAY",
    color: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    data: { vendorName: "Stripe", vendorDomain: "stripe.com", amount: 125, currency: "GBP", dueDate: "2026-05-20", description: "Stripe – Atlas annual fee", fixtureName: "stripe-125" },
  },
  // BATCH_REVIEW
  {
    label: "Anthropic £45k",
    tag: "BATCH_REVIEW",
    color: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    data: { vendorName: "Anthropic", vendorDomain: "anthropic.com", amount: 45000, currency: "GBP", dueDate: "2026-05-30", description: "Anthropic – Annual API usage agreement", fixtureName: "anthropic-45k" },
  },
  {
    label: "Vercel £800",
    tag: "BATCH_REVIEW",
    color: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    data: { vendorName: "Vercel", vendorDomain: "vercel.com", amount: 800, currency: "GBP", dueDate: "2026-05-25", description: "Vercel – Pro plan first invoice", fixtureName: "vercel-800-new" },
  },
  {
    label: "Slack £2,400",
    tag: "BATCH_REVIEW",
    color: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    data: { vendorName: "Slack", vendorDomain: "slack.com", amount: 2400, currency: "GBP", dueDate: "2026-06-01", description: "Slack – Annual Business+ renewal (4× typical monthly)", fixtureName: "slack-2400" },
  },
  {
    label: "Portfolio Co £15k",
    tag: "BATCH_REVIEW",
    color: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    data: { vendorName: "Portfolio Co", vendorDomain: "portfolio-co.com", amount: 15000, currency: "GBP", dueDate: "2026-05-31", description: "Portfolio Co – Consulting retainer Q2", sortCode: "20-00-00", accountNumber: "12345678", fixtureName: "portfolio-pmt-15k" },
  },
  // BLOCK
  {
    label: "TechSolutions £18k",
    tag: "BLOCK",
    color: "bg-red-500/10 text-red-400 border-red-500/20",
    data: { vendorName: "TechSolutions Ltd", vendorDomain: "techsolutions.co.uk", amount: 18000, currency: "GBP", dueDate: "2026-05-10", iban: "GB29NWBK60161331926819", description: "IT infrastructure consulting services", fixtureName: "techsolutions-18k" },
  },
  {
    label: "Linear BEC £450",
    tag: "BLOCK",
    color: "bg-red-500/10 text-red-400 border-red-500/20",
    data: { vendorName: "Linear Technologies", vendorDomain: "linear.app", amount: 450, currency: "GBP", dueDate: "2026-05-10", iban: "GB29NWBK60161399887755", description: "Linear – Software subscription (updated bank details)", fixtureName: "linear-bec" },
  },
  {
    label: "Acme Failing £3.5k",
    tag: "BATCH_REVIEW",
    color: "bg-amber-500/10 text-amber-400 border-amber-500/20",
    data: { vendorName: "Acme Corp", vendorDomain: "acmecorp.io", amount: 3500, currency: "GBP", dueDate: "2026-05-05", description: "Acme Corp – SaaS platform licence renewal", fixtureName: "acme-failing" },
  },
  {
    label: "Unknown IBAN £10k",
    tag: "BLOCK",
    color: "bg-red-500/10 text-red-400 border-red-500/20",
    data: { vendorName: "Unknown Vendor", vendorDomain: "unknown-vendor.io", amount: 10000, currency: "GBP", dueDate: "2026-05-08", iban: "DE89370400440532013000", description: "Professional services – payment required urgently", fixtureName: "unknown-iban" },
  },
];

type StreamEvent = { type: string; data: Record<string, unknown> };

export default function InboxPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [events, setEvents] = useState<StreamEvent[]>([]);
  const [card, setCard] = useState<DecisionCard | null>(null);
  const [loading, setLoading] = useState(false);
  const streamRef = useRef<EventSource | null>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/invoices/incoming").then(r => r.json()).then(setInvoices).catch(() => {});
  }, []);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [events]);

  async function fireFixture(fixture: typeof DEMO_FIXTURES[0]) {
    setEvents([]);
    setCard(null);
    setLoading(true);

    const res = await fetch("/api/invoices/incoming", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fixture.data),
    });
    const { id } = await res.json();
    setActiveId(id);
    setInvoices(prev => [{ ...fixture.data, id, receivedAt: new Date().toISOString(), status: "PENDING" } as Invoice, ...prev]);

    if (streamRef.current) streamRef.current.close();
    // Pass invoice data inline so the SSE serverless function doesn't need
    // a shared DB (each Vercel function has its own isolated /tmp).
    const invoiceJson = JSON.stringify({ ...fixture.data, id, receivedAt: new Date().toISOString(), status: "PENDING" });
    const invoicePayload = btoa(unescape(encodeURIComponent(invoiceJson)));
    const es = new EventSource(`/api/agent/stream/${id}?data=${encodeURIComponent(invoicePayload)}`);
    streamRef.current = es;

    const handle = (e: MessageEvent, type: string) => {
      const data = JSON.parse(e.data);
      setEvents(prev => [...prev, { type, data }]);
      if (type === "complete") {
        setCard(data.card);
        setLoading(false);
        es.close();
        setInvoices(prev => prev.map(inv => inv.id === id ? { ...inv, status: "DECIDED" } : inv));
      }
      if (type === "error") { setLoading(false); es.close(); }
    };

    ["thinking", "triage", "tool_call", "signal", "decision", "payment", "complete", "error", "status"].forEach(t => {
      es.addEventListener(t, (e: MessageEvent) => handle(e, t));
    });
  }

  return (
    <div className="flex h-[calc(100vh-53px)]">
      {/* LEFT: Inbox */}
      <div className="w-72 border-r border-zinc-800 flex flex-col">
        <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-400 uppercase tracking-widest">Inbox</span>
          <Badge variant="outline" className="text-zinc-500 text-xs">{invoices.length}</Badge>
        </div>

        {/* Demo fixture buttons */}
        <div className="px-4 py-3 border-b border-zinc-800 space-y-1 overflow-y-auto max-h-[55vh]">
          {(["AUTO_PAY", "BATCH_REVIEW", "BLOCK"] as const).map(group => (
            <div key={group} className="mb-2">
              <p className={`text-xs font-semibold uppercase tracking-widest mb-1 ${group === "AUTO_PAY" ? "text-emerald-600" : group === "BATCH_REVIEW" ? "text-amber-600" : "text-red-600"}`}>
                {group.replace("_", " ")}
              </p>
              {DEMO_FIXTURES.filter(f => f.tag === group).map(f => (
                <button
                  key={f.label}
                  onClick={() => fireFixture(f)}
                  disabled={loading}
                  className={`w-full text-left px-3 py-1.5 rounded border text-xs font-medium transition-all hover:opacity-90 disabled:opacity-40 mb-1 ${f.color}`}
                >
                  <div className="flex items-center justify-between">
                    <span>{f.label}</span>
                    <span className="text-xs opacity-50">→</span>
                  </div>
                </button>
              ))}
            </div>
          ))}
        </div>

        {/* Invoice list */}
        <div className="flex-1 overflow-y-auto">
          {invoices.map(inv => (
            <div
              key={inv.id}
              onClick={() => setActiveId(inv.id)}
              className={`px-4 py-3 border-b border-zinc-800/50 cursor-pointer hover:bg-zinc-900 transition-colors ${activeId === inv.id ? "bg-zinc-900" : ""}`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-zinc-200 truncate">{inv.vendorName}</span>
                <StatusBadge status={inv.status} />
              </div>
              <div className="text-xs text-zinc-500">
                £{inv.amount.toLocaleString()} · {inv.vendorDomain}
              </div>
            </div>
          ))}
          {invoices.length === 0 && (
            <div className="px-4 py-8 text-center text-xs text-zinc-600">
              Fire a demo invoice above
            </div>
          )}
        </div>
      </div>

      {/* MIDDLE: Agent stream */}
      <div className="flex-1 flex flex-col border-r border-zinc-800 min-w-0">
        <div className="px-4 py-3 border-b border-zinc-800 flex items-center gap-2">
          <span className="text-xs font-semibold text-zinc-400 uppercase tracking-widest">Agent</span>
          {loading && <span className="text-xs text-zinc-500 animate-pulse">thinking…</span>}
        </div>

        <div ref={logRef} className="flex-1 overflow-y-auto p-4 space-y-2 font-mono text-xs">
          {events.length === 0 && (
            <div className="text-zinc-600 text-center py-12">
              Select a fixture to watch the agent think
            </div>
          )}
          {events.map((ev, i) => <EventRow key={i} ev={ev} />)}
        </div>
      </div>

      {/* RIGHT: Decision card */}
      <div className="w-96 flex flex-col">
        <div className="px-4 py-3 border-b border-zinc-800">
          <span className="text-xs font-semibold text-zinc-400 uppercase tracking-widest">Decision Card</span>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          {card ? <DecisionCardView card={card} /> : (
            <div className="text-zinc-600 text-xs text-center py-12">
              Decision card will appear here
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function EventRow({ ev }: { ev: StreamEvent }) {
  const d = ev.data;
  if (ev.type === "thinking") return (
    <div className="text-zinc-400 leading-relaxed">
      <span className="text-zinc-600">[{d.model as string ?? "agent"}] </span>{d.text as string}
    </div>
  );
  if (ev.type === "tool_call") return (
    <div className="text-blue-400">
      <span className="text-zinc-500">→ tool: </span>{d.tool as string}
      <span className="text-zinc-600"> ({JSON.stringify(d.input)})</span>
    </div>
  );
  if (ev.type === "signal") return (
    <div className="text-cyan-400">
      <span className="text-zinc-500">✓ </span>
      <span className="text-zinc-300">{d.label as string}: </span>{d.value as string}
    </div>
  );
  if (ev.type === "decision") return (
    <div className={`font-semibold ${d.action === "AUTO_PAY" ? "text-emerald-400" : d.action === "BLOCK" ? "text-red-400" : "text-amber-400"}`}>
      ⬡ {d.action as string} · {d.ruleId as string}
    </div>
  );
  if (ev.type === "payment") return (
    <div className="text-emerald-400">
      💳 Payment {d.paymentId as string} → {d.status as string}
    </div>
  );
  if (ev.type === "triage") return (
    <div className="text-purple-400">
      <span className="text-zinc-500">Triage: </span>{d.classification as string}
      {d.flagReason ? <span className="text-amber-400"> ⚠ {d.flagReason as string}</span> : null}
    </div>
  );
  return null;
}

function DecisionCardView({ card }: { card: DecisionCard }) {
  const actionColor = {
    AUTO_PAY: "text-emerald-400 border-emerald-500/30 bg-emerald-500/5",
    BATCH_REVIEW: "text-amber-400 border-amber-500/30 bg-amber-500/5",
    BLOCK: "text-red-400 border-red-500/30 bg-red-500/5",
  }[card.action];

  return (
    <div className="space-y-3 text-xs">
      <div className={`border rounded-lg p-3 ${actionColor}`}>
        <div className="text-lg font-bold">{card.action.replace("_", " ")}</div>
        <div className="text-xs opacity-70 mt-0.5">{card.ruleId}</div>
      </div>

      <div className="text-zinc-400 leading-relaxed">{card.reasoning}</div>

      <Card className="bg-zinc-900 border-zinc-800 p-3 space-y-2">
        <div className="text-zinc-500 uppercase tracking-widest text-xs font-semibold mb-2">Signals</div>
        <SignalRow label="Specter" value={card.signals.specter.found ? `✓ ${card.signals.specter.growthSignal ?? "found"}` : "✗ No record"} ok={card.signals.specter.found} />
        {card.signals.specter.headcount && <SignalRow label="Headcount" value={`${card.signals.specter.headcount}`} ok />}
        {card.signals.specter.domainAgeDays !== undefined && (
          <SignalRow label="Domain age" value={`${card.signals.specter.domainAgeDays}d`} ok={card.signals.specter.domainAgeDays > 30} />
        )}
        <SignalRow label="Prior payments" value={`${card.signals.history.paymentsLast90d} in 90d`} ok={card.signals.history.paymentsLast90d > 0} />
        {card.signals.history.amountDeviation !== undefined && (
          <SignalRow label="Amount vs typical" value={`${card.signals.history.amountDeviation}×`} ok={card.signals.history.amountDeviation < 2} />
        )}
        <SignalRow label="CH registered" value={card.signals.companiesHouse.registered ? "Yes" : "No"} ok={card.signals.companiesHouse.registered} />
        {card.signals.companiesHouse.bankDetailsMatch !== undefined && (
          <SignalRow label="Bank details match" value={card.signals.companiesHouse.bankDetailsMatch ? "Yes" : "No"} ok={card.signals.companiesHouse.bankDetailsMatch} />
        )}
      </Card>

      <div className="flex items-center justify-between text-zinc-600 pt-1">
        <span>Confidence: <span className="text-zinc-300">{Math.round(card.confidence * 100)}%</span></span>
        <span>Model: <span className="text-zinc-300">{card.modelUsed}</span></span>
      </div>
    </div>
  );
}

function SignalRow({ label, value, ok }: { label: string; value: string; ok: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-zinc-500">{label}</span>
      <span className={ok ? "text-zinc-200" : "text-red-400"}>{value}</span>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    PENDING: "text-zinc-500",
    PROCESSING: "text-blue-400 animate-pulse",
    DECIDED: "text-zinc-600",
  };
  return <span className={`text-xs ${map[status] ?? "text-zinc-500"}`}>{status}</span>;
}
