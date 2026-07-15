import { z } from "zod";

export const preferencesSchema = z.object({
  reducedMotion: z.boolean(),
  emailServiceMessages: z.boolean(),
  emailMarketing: z.boolean(),
});

export type PreferencesInput = z.infer<typeof preferencesSchema>;
