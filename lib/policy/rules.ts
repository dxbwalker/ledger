import { Rule } from "@/lib/types";

export const rules: Rule[] = [
  {
    id: "R01_KNOWN_VENDOR_SMALL_RECURRING",
    name: "Known vendor, small amount, matches pattern",
    when: (s) =>
      s.history.paymentsLast90d >= 2 &&
      s.amountDeviation !== undefined &&
      s.amountDeviation < 1.5 &&
      s.amount < 500 &&
      s.specter.growthSignal !== "declining",
    action: "AUTO_PAY",
  },
  {
    id: "R02_KNOWN_VENDOR_STRONG_SIGNALS",
    name: "Known vendor, healthy Specter profile, amount in pattern",
    when: (s) =>
      s.history.paymentsLast90d >= 1 &&
      s.specter.found &&
      s.specter.growthSignal !== "declining" &&
      s.amount < 5000 &&
      (s.amountDeviation ?? 0) < 2,
    action: "AUTO_PAY",
  },
  {
    id: "R03_NEW_VENDOR_THIN_SPECTER",
    name: "New vendor with weak or missing Specter footprint",
    when: (s) =>
      s.history.paymentsLast90d === 0 &&
      (!s.specter.found || (s.specter.headcount ?? 0) < 5),
    action: "BLOCK",
  },
  {
    id: "R04_FRESH_DOMAIN",
    name: "Domain registered less than 30 days ago",
    when: (s) => (s.specter.domainAgeDays ?? 9999) < 30,
    action: "BLOCK",
  },
  {
    id: "R05_BANK_DETAILS_MISMATCH",
    name: "Companies House registration does not match bank details",
    when: (s) =>
      s.companiesHouse.registered === true &&
      s.companiesHouse.bankDetailsMatch === false,
    action: "BLOCK",
  },
  {
    id: "R06_AMOUNT_OUTLIER",
    name: "Amount is a significant outlier vs vendor payment history",
    when: (s) =>
      s.amountDeviation !== undefined && s.amountDeviation >= 3,
    action: "BATCH_REVIEW",
  },
  {
    id: "R07_DECLINING_VENDOR",
    name: "Vendor showing declining Specter signals",
    when: (s) => s.specter.growthSignal === "declining",
    action: "BATCH_REVIEW",
  },
  {
    id: "R99_DEFAULT",
    name: "Default — escalate to human when no other rule matched",
    when: () => true,
    action: "BATCH_REVIEW",
  },
];
