interface CHRecord {
  registered: boolean;
  registeredDate?: string;
  bankDetailsMatch?: boolean;
}

const RECORDS: Record<string, CHRecord> = {
  "Linear": { registered: true, registeredDate: "2019-01-15", bankDetailsMatch: true },
  "Notion": { registered: true, registeredDate: "2018-06-01", bankDetailsMatch: true },
  "Amazon Web Services": { registered: true, registeredDate: "2006-04-01", bankDetailsMatch: true },
  "Stripe": { registered: true, registeredDate: "2011-09-01", bankDetailsMatch: true },
  "Anthropic": { registered: true, registeredDate: "2021-01-01", bankDetailsMatch: true },
  "Vercel": { registered: true, registeredDate: "2015-01-01", bankDetailsMatch: true },
  "Slack": { registered: true, registeredDate: "2013-08-01", bankDetailsMatch: true },
  "Portfolio Co": { registered: true, registeredDate: "2021-03-15", bankDetailsMatch: true },
  // Fraud fixtures
  "TechSolutions Ltd": { registered: true, registeredDate: new Date(Date.now() - 10 * 86400000).toISOString().split("T")[0], bankDetailsMatch: false },
  "Linear Technologies": { registered: true, registeredDate: "2019-01-15", bankDetailsMatch: false }, // BEC fraud
  "Acme Corp": { registered: true, registeredDate: "2015-03-01", bankDetailsMatch: true },
  "Unknown Vendor": { registered: false },
};

export function lookup(vendorName: string): CHRecord {
  return RECORDS[vendorName] ?? { registered: false };
}
