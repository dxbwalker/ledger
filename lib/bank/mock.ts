import { PaymentRecord } from "@/lib/types";
import { randomUUID } from "crypto";

// In-memory state (resets on server restart — fine for demo)
const payments = new Map<string, PaymentRecord>();

// Seeded payment history per vendor domain
const HISTORY: Record<string, { count: number; typicalAmount: number }> = {
  "linear.app": { count: 6, typicalAmount: 89 },
  "notion.so": { count: 4, typicalAmount: 240 },
  "aws.amazon.com": { count: 8, typicalAmount: 420 },
  "stripe.com": { count: 3, typicalAmount: 125 },
  "anthropic.com": { count: 3, typicalAmount: 3750 },
  "vercel.com": { count: 0, typicalAmount: 0 },
  "slack.com": { count: 5, typicalAmount: 600 },
};

export function getPaymentHistory(vendorDomain: string) {
  const h = HISTORY[vendorDomain] ?? { count: 0, typicalAmount: 0 };
  return {
    paymentsLast90d: h.count,
    typicalAmount: h.typicalAmount || undefined,
  };
}

export function executePayment(
  invoiceId: string,
  vendorName: string,
  amount: number,
  currency: string
): PaymentRecord {
  const record: PaymentRecord = {
    id: randomUUID(),
    invoiceId,
    vendorName,
    amount,
    currency,
    status: "PENDING",
    createdAt: new Date().toISOString(),
  };
  payments.set(record.id, record);

  // Simulate settlement after 2 seconds
  setTimeout(() => {
    const p = payments.get(record.id);
    if (p) {
      p.status = "SETTLED";
      p.settledAt = new Date().toISOString();
    }
  }, 2000);

  return record;
}

export function getPayment(id: string): PaymentRecord | undefined {
  return payments.get(id);
}

export function listPayments(): PaymentRecord[] {
  return Array.from(payments.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}
