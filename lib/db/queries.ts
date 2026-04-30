import Database from "better-sqlite3";
import { join } from "path";
import { DecisionCard, Invoice } from "@/lib/types";

// Vercel serverless: only /tmp is writable at runtime
const DB_PATH = process.env.VERCEL
  ? "/tmp/ledger.db"
  : join(process.cwd(), "ledger.db");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  vendor_name TEXT NOT NULL,
  vendor_domain TEXT NOT NULL,
  amount REAL NOT NULL,
  currency TEXT NOT NULL DEFAULT 'GBP',
  due_date TEXT,
  iban TEXT,
  sort_code TEXT,
  account_number TEXT,
  description TEXT,
  received_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  fixture_name TEXT
);
CREATE TABLE IF NOT EXISTS decisions (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL,
  action TEXT NOT NULL,
  rule_id TEXT NOT NULL,
  rule_name TEXT NOT NULL,
  confidence REAL NOT NULL,
  reasoning TEXT NOT NULL,
  signals TEXT NOT NULL,
  model_used TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  FOREIGN KEY (invoice_id) REFERENCES invoices(id)
);
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL,
  vendor_name TEXT NOT NULL,
  amount REAL NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  created_at TEXT NOT NULL,
  settled_at TEXT
);
`;

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (_db) return _db;
  _db = new Database(DB_PATH);
  _db.pragma("journal_mode = WAL");
  _db.exec(SCHEMA);
  return _db;
}

// ─── Invoices ────────────────────────────────────────────────────────────────

export function insertInvoice(inv: Invoice): void {
  const db = getDb();
  db.prepare(`
    INSERT OR REPLACE INTO invoices
      (id, vendor_name, vendor_domain, amount, currency, due_date,
       iban, sort_code, account_number, description, received_at, status, fixture_name)
    VALUES
      (@id, @vendorName, @vendorDomain, @amount, @currency, @dueDate,
       @iban, @sortCode, @accountNumber, @description, @receivedAt, @status, @fixtureName)
  `).run({
    id: inv.id,
    vendorName: inv.vendorName,
    vendorDomain: inv.vendorDomain,
    amount: inv.amount,
    currency: inv.currency,
    dueDate: inv.dueDate,
    iban: inv.iban ?? null,
    sortCode: inv.sortCode ?? null,
    accountNumber: inv.accountNumber ?? null,
    description: inv.description,
    receivedAt: inv.receivedAt,
    status: inv.status,
    fixtureName: inv.fixtureName ?? null,
  });
}

export function listInvoices(): Invoice[] {
  return getDb()
    .prepare("SELECT * FROM invoices ORDER BY received_at DESC")
    .all()
    .map(row => rowToInvoice(row as Record<string, unknown>));
}

export function getInvoice(id: string): Invoice | null {
  const row = getDb().prepare("SELECT * FROM invoices WHERE id = ?").get(id);
  return row ? rowToInvoice(row as Record<string, unknown>) : null;
}

export function updateInvoiceStatus(id: string, status: Invoice["status"]): void {
  getDb().prepare("UPDATE invoices SET status = ? WHERE id = ?").run(status, id);
}

function rowToInvoice(row: Record<string, unknown>): Invoice {
  return {
    id: row.id as string,
    vendorName: row.vendor_name as string,
    vendorDomain: row.vendor_domain as string,
    amount: row.amount as number,
    currency: row.currency as string,
    dueDate: row.due_date as string,
    iban: (row.iban as string) ?? undefined,
    sortCode: (row.sort_code as string) ?? undefined,
    accountNumber: (row.account_number as string) ?? undefined,
    description: row.description as string,
    receivedAt: row.received_at as string,
    status: row.status as Invoice["status"],
    fixtureName: (row.fixture_name as string) ?? undefined,
  };
}

// ─── Decisions ───────────────────────────────────────────────────────────────

export function insertDecision(card: DecisionCard): void {
  getDb().prepare(`
    INSERT OR REPLACE INTO decisions
      (id, invoice_id, action, rule_id, rule_name, confidence, reasoning,
       signals, model_used, timestamp)
    VALUES
      (@id, @invoiceId, @action, @ruleId, @ruleName, @confidence, @reasoning,
       @signals, @modelUsed, @timestamp)
  `).run({
    id: card.id,
    invoiceId: card.invoiceId,
    action: card.action,
    ruleId: card.ruleId,
    ruleName: card.ruleName,
    confidence: card.confidence,
    reasoning: card.reasoning,
    signals: JSON.stringify(card.signals),
    modelUsed: card.modelUsed,
    timestamp: card.timestamp,
  });
}

export function listDecisions(): DecisionCard[] {
  return getDb()
    .prepare("SELECT * FROM decisions ORDER BY timestamp DESC")
    .all()
    .map(row => rowToCard(row as Record<string, unknown>));
}

export function getDecision(invoiceId: string): DecisionCard | null {
  const row = getDb()
    .prepare("SELECT * FROM decisions WHERE invoice_id = ?")
    .get(invoiceId);
  return row ? rowToCard(row as Record<string, unknown>) : null;
}

function rowToCard(row: Record<string, unknown>): DecisionCard {
  return {
    id: row.id as string,
    invoiceId: row.invoice_id as string,
    action: row.action as DecisionCard["action"],
    ruleId: row.rule_id as string,
    ruleName: row.rule_name as string,
    confidence: row.confidence as number,
    reasoning: row.reasoning as string,
    signals: JSON.parse(row.signals as string),
    modelUsed: row.model_used as DecisionCard["modelUsed"],
    timestamp: row.timestamp as string,
  };
}
