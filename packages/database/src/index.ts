export type { Database, Json } from "./database.generated";
export * from "./storage";

export const PRIVATE_STORAGE_BUCKETS = [
  "user-documents-quarantine",
  "user-documents-approved",
  "generated-pdfs",
  "generated-resumes",
  "private-exports",
] as const;
