import { describe, expect, it } from "vitest";

import { generateSmartRoadmap, planTimeline } from "./index";

describe("timeline dependency engine", () => {
  it("keeps parallel branches off the critical path", () => {
    const plan = planTimeline(
      [
        {
          id: "profile",
          title: "Profile",
          minimumDays: 2,
          maximumDays: 3,
          dependencies: [],
          externalWait: false,
        },
        {
          id: "skills",
          title: "Skills",
          minimumDays: 5,
          maximumDays: 7,
          dependencies: ["profile"],
          externalWait: false,
        },
        {
          id: "documents",
          title: "Documents",
          minimumDays: 3,
          maximumDays: 6,
          dependencies: ["profile"],
          externalWait: false,
        },
        {
          id: "apply",
          title: "Apply",
          minimumDays: 1,
          maximumDays: 2,
          dependencies: ["skills", "documents"],
          externalWait: true,
        },
      ],
      7,
    );
    expect(plan.earliestCompletionDays).toBe(8);
    expect(plan.stepWindows.apply).toEqual({
      earliestStartDay: 7,
      earliestEndDay: 8,
      latestStartDay: 10,
      latestEndDay: 12,
    });
    expect(plan.feasible).toBe(false);
    expect(plan.warnings).toHaveLength(2);
  });

  it("builds a personalized mobility roadmap without inventing official facts", () => {
    const roadmap = generateSmartRoadmap({
      goalMode: "work-abroad",
      currentRole: "Customer support associate",
      targetRole: "Customer success specialist",
      skills: ["customer service", "Excel", "CRM"],
      budgetRange: "minimal",
      weeklyLearningHours: 8,
      timelineDays: 90,
      originCountry: "IN",
      destinationCountry: "AE",
      countryPackPublished: false,
    });

    expect(roadmap.jurisdiction).toBe("AE");
    expect(roadmap.evidenceStatus).toBe("framework");
    expect(roadmap.steps).toHaveLength(9);
    expect(
      roadmap.steps.find((step) => step.id === "route-verification"),
    ).toMatchObject({ evidenceStatus: "framework" });
    expect(roadmap.timeline.earliestCompletionDays).toBeGreaterThan(0);
    expect(JSON.stringify(roadmap)).not.toMatch(/guaranteed|eligible for/i);

    const publishedPackRoadmap = generateSmartRoadmap({
      goalMode: "work-abroad",
      currentRole: "Customer support associate",
      skills: ["customer service"],
      budgetRange: "moderate",
      weeklyLearningHours: 6,
      timelineDays: 120,
      originCountry: "IN",
      destinationCountry: "AE",
      countryPackPublished: true,
    });
    expect(publishedPackRoadmap.evidenceStatus).toBe("framework");
    expect(publishedPackRoadmap.timeline.warnings).toContainEqual(
      expect.stringMatching(/does not by itself verify/u),
    );
  });

  it("rejects cycles", () => {
    expect(() =>
      planTimeline(
        [
          {
            id: "a",
            title: "A",
            minimumDays: 1,
            maximumDays: 1,
            dependencies: ["b"],
            externalWait: false,
          },
          {
            id: "b",
            title: "B",
            minimumDays: 1,
            maximumDays: 1,
            dependencies: ["a"],
            externalWait: false,
          },
        ],
        10,
      ),
    ).toThrow(/DAG/);
  });
});
