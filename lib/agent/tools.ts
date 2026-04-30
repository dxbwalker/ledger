import Anthropic from "@anthropic-ai/sdk";

export const agentTools: Anthropic.Tool[] = [
  {
    name: "specter_lookup",
    description: "Look up a company in Specter by domain to get ground truth: headcount, funding stage, growth signals, domain age.",
    input_schema: {
      type: "object" as const,
      properties: {
        domain: { type: "string", description: "Company domain, e.g. linear.app" },
      },
      required: ["domain"],
    },
  },
  {
    name: "get_payment_history",
    description: "Get our payment history with a vendor by domain. Returns count of payments in last 90 days and typical amount.",
    input_schema: {
      type: "object" as const,
      properties: {
        vendor_domain: { type: "string" },
      },
      required: ["vendor_domain"],
    },
  },
  {
    name: "companies_house_lookup",
    description: "Check UK Companies House registration for a vendor. Returns registration status, date, and whether bank details match the registered entity.",
    input_schema: {
      type: "object" as const,
      properties: {
        vendor_name: { type: "string" },
      },
      required: ["vendor_name"],
    },
  },
];
