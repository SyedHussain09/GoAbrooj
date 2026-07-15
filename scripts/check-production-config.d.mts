export interface ProductionConfigurationIssue {
  key: string;
  reason: string;
}

export function auditProductionEnvironment(
  environment: Record<string, string | undefined>,
  now?: Date,
): ProductionConfigurationIssue[];
