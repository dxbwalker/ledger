const BASE = "https://app.tryspecter.com/api/v1";
const KEY = process.env.SPECTER_API_KEY ?? "";

export interface SpecterCompany {
  id: string;
  name: string;
  domain: string;
  headcount?: number;
  fundingStage?: string;
  growthStage?: string;
  growthSignal?: "strong" | "neutral" | "declining";
  domainAgeDays?: number;
  description?: string;
  founded_year?: number;
  operating_status?: string;
}

async function specterGet(path: string) {
  if (!KEY) throw new Error("SPECTER_API_KEY not set");
  const res = await fetch(`${BASE}${path}`, {
    headers: { "X-API-Key": KEY, "Content-Type": "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Specter ${res.status}: ${await res.text()}`);
  return res.json();
}

export async function lookupByDomain(domain: string): Promise<SpecterCompany | null> {
  try {
    // Search by domain name (use the domain root as query)
    const query = domain.split(".")[0]; // e.g. "stripe" from "stripe.com"
    const results = await specterGet(`/companies/search?query=${encodeURIComponent(query)}`);
    const arr = Array.isArray(results) ? results : results?.data ?? [];
    // Prefer exact domain match, then partial match, then first result
    const exact = arr.find((c: Record<string, unknown>) => String(c.domain ?? "").toLowerCase() === domain.toLowerCase());
    const partial = arr.find((c: Record<string, unknown>) => String(c.domain ?? "").toLowerCase().endsWith(`.${domain.split(".").slice(-2).join(".")}`));
    const match = exact ?? partial ?? arr[0] ?? null;
    if (!match) return null;
    // Fetch full details
    return await getById(String(match.id));
  } catch {
    return null;
  }
}

export async function getById(companyId: string): Promise<SpecterCompany> {
  const raw = await specterGet(`/companies/${companyId}`);
  return normalise(raw);
}

function normalise(raw: Record<string, unknown>): SpecterCompany {
  const funding = raw.funding as Record<string, unknown> | undefined;
  const web = raw.web as Record<string, unknown> | undefined;

  return {
    id: String(raw.id ?? ""),
    name: String(raw.organization_name ?? raw.name ?? ""),
    domain: typeof raw.website === "string" ? raw.website : String(raw.domain ?? ""),
    headcount: Number(raw.employee_count ?? 0) || undefined,
    fundingStage: String(funding?.last_round ?? raw.growth_stage ?? "") || undefined,
    growthStage: String(raw.growth_stage ?? "") || undefined,
    growthSignal: deriveGrowthSignal(raw),
    // domain age: derive from web signals if available
    domainAgeDays: web?.domain_age_days != null ? Number(web.domain_age_days) : undefined,
    description: String(raw.description ?? "") || undefined,
    founded_year: raw.founded_year ? Number(raw.founded_year) : undefined,
    operating_status: String(raw.operating_status ?? "") || undefined,
  };
}

function deriveGrowthSignal(raw: Record<string, unknown>): "strong" | "neutral" | "declining" {
  const highlights = raw.new_highlights as Record<string, unknown> | undefined;
  if (highlights?.funding_highlights || raw.organization_rank != null && Number(raw.organization_rank) < 1000) {
    return "strong";
  }
  const status = String(raw.operating_status ?? "").toLowerCase();
  if (status.includes("closed") || status.includes("acquired")) return "declining";
  const stage = String(raw.growth_stage ?? "").toLowerCase();
  if (["late", "exit", "growing"].includes(stage)) return "strong";
  if (stage === "no_funding") return "neutral";
  return "neutral";
}
