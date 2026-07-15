import { GOAL_MODES } from "@goabrooj/shared";
import { z } from "zod";

export const onboardingSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, "Enter at least 2 characters.")
      .max(80),
    goalMode: z.enum(GOAL_MODES),
    citizenship: z.string().length(2),
    currentCountry: z.string().length(2),
    city: z.string().trim().max(80).optional(),
    educationLevel: z.enum([
      "secondary",
      "diploma",
      "bachelors",
      "masters",
      "doctorate",
      "other",
    ]),
    experienceYears: z.number().min(0).max(60),
    currentRole: z.string().trim().min(2).max(120),
    skills: z.array(z.string().trim().min(1).max(80)).min(1).max(30),
    destinationCountry: z.string().length(2).nullable(),
    budgetRange: z.enum(["minimal", "moderate", "flexible", "unknown"]),
    timelineDays: z.number().int().min(7).max(730),
    weeklyLearningHours: z.number().int().min(0).max(80),
    serviceConsent: z
      .boolean()
      .refine(
        (confirmed) => confirmed,
        "Service processing consent is required.",
      ),
    aiConsent: z.boolean(),
  })
  .superRefine((data, context) => {
    if (
      ["work-abroad", "study-abroad", "compare-countries"].includes(
        data.goalMode,
      ) &&
      !data.destinationCountry
    ) {
      context.addIssue({
        code: "custom",
        path: ["destinationCountry"],
        message: "Choose a destination for this goal.",
      });
    }
  });

export type OnboardingInput = z.infer<typeof onboardingSchema>;
