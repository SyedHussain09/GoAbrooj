import "server-only";

import {
  inspectServerEnvironment,
  type ServerEnvironment,
  type ServerEnvironmentInspection,
} from "@goabrooj/config/server";

export function inspectCurrentServerEnvironment(): ServerEnvironmentInspection {
  return inspectServerEnvironment(process.env);
}

export function requireServerEnvironment(): ServerEnvironment {
  const inspection = inspectCurrentServerEnvironment();
  if (!inspection.success) {
    throw new Error("Server integration configuration is invalid.");
  }
  return inspection.environment;
}
