import { rules } from "./rules";
import { DecisionAction, RuleSignals } from "@/lib/types";

export interface EvaluationResult {
  action: DecisionAction;
  ruleId: string;
  ruleName: string;
}

export function evaluate(signals: RuleSignals): EvaluationResult {
  for (const rule of rules) {
    if (rule.when(signals)) {
      return {
        action: rule.action,
        ruleId: rule.id,
        ruleName: rule.name,
      };
    }
  }
  // Unreachable — R99_DEFAULT always matches — but TypeScript needs this
  return {
    action: "BATCH_REVIEW",
    ruleId: "R99_DEFAULT",
    ruleName: "Default — escalate to human when no other rule matched",
  };
}
