export type DecisionAction = "AUTO_PAY" | "BATCH_REVIEW" | "BLOCK";

export interface DecisionCard {
  id: string;
  invoiceId: string;
  action: DecisionAction;
  ruleId: string;
  ruleName: string;
  confidence: number;
  reasoning: string;
  signals: {
    specter: {
      found: boolean;
      companyId?: string;
      headcount?: number;
      fundingStage?: string;
      growthSignal?: "strong" | "neutral" | "declining";
      domainAgeDays?: number;
    };
    history: {
      paymentsLast90d: number;
      typicalAmount?: number;
      amountDeviation?: number;
    };
    companiesHouse: {
      registered: boolean;
      registeredDate?: string;
      bankDetailsMatch?: boolean;
    };
  };
  modelUsed: "haiku-4-5" | "opus-4-7" | "policy-engine";
  timestamp: string;
}

export interface Invoice {
  id: string;
  vendorName: string;
  vendorDomain: string;
  amount: number;
  currency: string;
  dueDate: string;
  iban?: string;
  sortCode?: string;
  accountNumber?: string;
  description: string;
  receivedAt: string;
  status: "PENDING" | "PROCESSING" | "DECIDED";
  fixtureName?: string;
}

export interface RuleSignals {
  amount: number;
  amountDeviation?: number;
  specter: DecisionCard["signals"]["specter"];
  history: DecisionCard["signals"]["history"];
  companiesHouse: DecisionCard["signals"]["companiesHouse"];
}

export interface Rule {
  id: string;
  name: string;
  when: (s: RuleSignals) => boolean;
  action: DecisionAction;
}

export interface PaymentRecord {
  id: string;
  invoiceId: string;
  vendorName: string;
  amount: number;
  currency: string;
  status: "PENDING" | "SETTLED" | "FAILED";
  createdAt: string;
  settledAt?: string;
}
