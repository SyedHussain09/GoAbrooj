"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  Compass,
  LoaderCircle,
  LockKeyhole,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { GOAL_MODES } from "@goabrooj/shared";
import { onboardingSchema, type OnboardingInput } from "./schema";

const goalLabels: Record<(typeof GOAL_MODES)[number], string> = {
  "career-india": "Build my career in India",
  "work-abroad": "Find work abroad",
  "study-abroad": "Study abroad",
  "career-change": "Change my career",
  "skills-to-job": "Turn my skills into a job",
  "compare-countries": "Compare countries",
  "improve-resume": "Improve my resume",
  "verify-opportunity": "Verify an opportunity",
  "learn-skills": "Learn in-demand skills",
  "ai-career-tools": "Use modern digital tools in my career",
};

const steps = ["Goal", "Starting point", "Constraints", "Consent"] as const;

export function OnboardingForm() {
  const [step, setStep] = useState(0);
  const [serverMessage, setServerMessage] = useState("");
  const form = useForm<OnboardingInput>({
    resolver: zodResolver(onboardingSchema),
    mode: "onBlur",
    defaultValues: {
      displayName: "",
      goalMode: "work-abroad",
      citizenship: "IN",
      currentCountry: "IN",
      city: "",
      educationLevel: "bachelors",
      experienceYears: 0,
      currentRole: "",
      skills: [],
      destinationCountry: "AE",
      budgetRange: "unknown",
      timelineDays: 90,
      weeklyLearningHours: 5,
      serviceConsent: false,
      aiConsent: false,
    },
  });
  const goal = useWatch({ control: form.control, name: "goalMode" });
  const needsDestination = [
    "work-abroad",
    "study-abroad",
    "compare-countries",
  ].includes(goal);
  const progress = ((step + 1) / steps.length) * 100;
  const fieldsByStep = useMemo(
    () =>
      [
        ["goalMode"],
        [
          "displayName",
          "citizenship",
          "currentCountry",
          "educationLevel",
          "experienceYears",
          "currentRole",
          "skills",
        ],
        [
          "destinationCountry",
          "budgetRange",
          "timelineDays",
          "weeklyLearningHours",
        ],
        ["serviceConsent", "aiConsent"],
      ] as Array<Array<keyof OnboardingInput>>,
    [],
  );

  async function nextStep() {
    const valid = await form.trigger(fieldsByStep[step] ?? []);
    if (valid) setStep((current) => Math.min(steps.length - 1, current + 1));
  }

  async function onSubmit(data: OnboardingInput) {
    setServerMessage("");
    const response = await fetch("/api/onboarding", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    });
    const payload = (await response.json()) as { message?: string };
    setServerMessage(
      payload.message ??
        (response.ok
          ? "Your Skill Passport is saved."
          : "The profile could not be saved."),
    );
  }

  const errors = form.formState.errors;
  return (
    <form
      className="onboarding-form"
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
    >
      <div
        className="onboarding-progress"
        aria-label={`Step ${step + 1} of ${steps.length}`}
      >
        <span style={{ width: `${progress}%` }} />
      </div>
      <ol className="step-labels">
        {steps.map((label, index) => (
          <li className={index <= step ? "is-active" : ""} key={label}>
            <span>{index + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <fieldset>
          <legend>What decision are you making?</legend>
          <p className="field-intro">
            This choice changes the questions and evidence GoAbrooj uses.
          </p>
          <div className="goal-choice-grid">
            {GOAL_MODES.map((value) => (
              <label
                key={value}
                className={goal === value ? "is-selected" : ""}
              >
                <input
                  type="radio"
                  value={value}
                  {...form.register("goalMode")}
                />
                <Compass size={18} />
                <span>{goalLabels[value]}</span>
                <Check size={15} className="choice-check" />
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {step === 1 && (
        <fieldset>
          <legend>Tell us where you are starting</legend>
          <p className="field-intro">
            Use truthful information. You can update it as your evidence
            changes.
          </p>
          <div className="form-grid">
            <label>
              <span>Display name</span>
              <input {...form.register("displayName")} autoComplete="name" />
              {errors.displayName && (
                <small className="field-error">
                  {errors.displayName.message}
                </small>
              )}
            </label>
            <label>
              <span>Citizenship</span>
              <select {...form.register("citizenship")}>
                <option value="IN">India</option>
                <option value="AE">United Arab Emirates</option>
              </select>
            </label>
            <label>
              <span>Current country</span>
              <select {...form.register("currentCountry")}>
                <option value="IN">India</option>
                <option value="AE">United Arab Emirates</option>
              </select>
            </label>
            <label>
              <span>City (optional)</span>
              <input {...form.register("city")} autoComplete="address-level2" />
            </label>
            <label>
              <span>Education level</span>
              <select {...form.register("educationLevel")}>
                <option value="secondary">Secondary</option>
                <option value="diploma">Diploma</option>
                <option value="bachelors">Bachelor&apos;s</option>
                <option value="masters">Master&apos;s</option>
                <option value="doctorate">Doctorate</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label>
              <span>Years of experience</span>
              <input
                type="number"
                min="0"
                max="60"
                step="0.5"
                {...form.register("experienceYears", { valueAsNumber: true })}
              />
            </label>
            <label className="field-wide">
              <span>Current or most recent role</span>
              <input
                {...form.register("currentRole")}
                placeholder="For example: customer support associate"
              />
              {errors.currentRole && (
                <small className="field-error">
                  {errors.currentRole.message}
                </small>
              )}
            </label>
            <label className="field-wide">
              <span>Skills, separated by commas</span>
              <textarea
                rows={3}
                onChange={(event) =>
                  form.setValue(
                    "skills",
                    event.target.value
                      .split(",")
                      .map((item) => item.trim())
                      .filter(Boolean),
                    { shouldValidate: true },
                  )
                }
                placeholder="For example: Excel, customer service, SQL"
              />
              {errors.skills && (
                <small className="field-error">Add at least one skill.</small>
              )}
            </label>
          </div>
        </fieldset>
      )}

      {step === 2 && (
        <fieldset>
          <legend>Set practical boundaries</legend>
          <p className="field-intro">
            These influence feasibility, not your worth or potential.
          </p>
          <div className="form-grid">
            {needsDestination && (
              <label>
                <span>Preferred destination</span>
                <select {...form.register("destinationCountry")}>
                  <option value="AE">United Arab Emirates</option>
                  <option value="IN">India</option>
                </select>
                {errors.destinationCountry && (
                  <small className="field-error">
                    {errors.destinationCountry.message}
                  </small>
                )}
              </label>
            )}
            <label>
              <span>Budget flexibility</span>
              <select {...form.register("budgetRange")}>
                <option value="unknown">Not decided</option>
                <option value="minimal">Keep costs minimal</option>
                <option value="moderate">Moderate budget</option>
                <option value="flexible">Flexible budget</option>
              </select>
            </label>
            <label>
              <span>Target timeline</span>
              <select
                {...form.register("timelineDays", { valueAsNumber: true })}
              >
                <option value="30">30 days</option>
                <option value="60">60 days</option>
                <option value="90">90 days</option>
                <option value="180">6 months</option>
                <option value="365">12 months</option>
              </select>
            </label>
            <label>
              <span>Learning hours each week</span>
              <input
                type="number"
                min="0"
                max="80"
                {...form.register("weeklyLearningHours", {
                  valueAsNumber: true,
                })}
              />
            </label>
          </div>
          <div className="timeline-note">
            <CircleAlert size={17} />
            <p>
              Your selected date is a planning target. GoAbrooj will not shorten
              an official process or external waiting period to fit it.
            </p>
          </div>
        </fieldset>
      )}

      {step === 3 && (
        <fieldset>
          <legend>Choose how your data is used</legend>
          <p className="field-intro">
            Service processing is necessary to create your private profile.
            Model-assisted guidance is separate and optional.
          </p>
          <label className="check-field">
            <input type="checkbox" {...form.register("serviceConsent")} />
            <span>
              <strong>Use my profile to provide GoAbrooj services.</strong>Store
              structured data, generate recommendations, and maintain roadmap
              history under the privacy controls.
            </span>
          </label>
          {errors.serviceConsent && (
            <p className="field-error" role="alert">
              {errors.serviceConsent.message}
            </p>
          )}
          <label className="check-field">
            <input type="checkbox" {...form.register("aiConsent")} />
            <span>
              <strong>Allow model-assisted guidance when enabled.</strong>
              Optional. Your documents are not sent to the model, and the
              roadmap and profile tools remain available without it.
            </span>
          </label>
          <div className="consent-lock">
            <LockKeyhole size={16} />
            You can review consent history and withdraw optional model
            processing in privacy settings.
          </div>
        </fieldset>
      )}

      {serverMessage && (
        <p className="form-message" role="status">
          {serverMessage}
        </p>
      )}
      <div className="form-navigation">
        {step > 0 ? (
          <button
            type="button"
            className="button button-secondary"
            onClick={() => setStep((current) => current - 1)}
          >
            <ArrowLeft size={17} /> Back
          </button>
        ) : (
          <span />
        )}
        {step < steps.length - 1 ? (
          <button
            type="button"
            className="button button-primary"
            onClick={nextStep}
          >
            Continue <ArrowRight size={17} />
          </button>
        ) : (
          <button
            type="submit"
            className="button button-primary"
            disabled={form.formState.isSubmitting}
          >
            {form.formState.isSubmitting ? (
              <>
                <LoaderCircle className="spinner" size={17} /> Saving…
              </>
            ) : (
              <>
                Save Skill Passport <ArrowRight size={17} />
              </>
            )}
          </button>
        )}
      </div>
    </form>
  );
}
