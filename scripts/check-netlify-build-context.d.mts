import type { ProductionConfigurationIssue } from "./check-production-config.mjs";

export function auditNetlifyBuildEnvironment(
  environment: Record<string, string | undefined>,
  now?: Date,
): ProductionConfigurationIssue[];
