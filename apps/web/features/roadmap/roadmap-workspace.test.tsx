import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RoadmapWorkspace } from "./roadmap-workspace";
import type { RoadmapView } from "./types";

const roadmap: RoadmapView = {
  id: "a5000000-0000-4000-8000-000000000001",
  version: 1,
  title: "Your roadmap to an international work move",
  subtitle: "A private dependency-aware plan.",
  jurisdiction: "AE",
  targetDays: 90,
  earliestCompletionDays: 30,
  latestCompletionDays: 60,
  feasible: true,
  evidenceStatus: "framework",
  warnings: ["External processing periods cannot be shortened by GoAbrooj."],
  generatorVersion: "roadmap-rules-v1",
  createdAt: "2026-07-15T00:00:00.000Z",
  steps: [
    {
      id: "b5000000-0000-4000-8000-000000000002",
      key: "direction",
      sequence: 0,
      phase: "direction",
      title: "Lock the target outcome",
      description: "Define the result and constraints before taking action.",
      outcome: "A clear and reviewable decision brief.",
      checklist: ["Write the target", "Record the constraints"],
      minimumDays: 2,
      maximumDays: 3,
      earliestStartDay: 0,
      earliestEndDay: 2,
      latestStartDay: 0,
      latestEndDay: 3,
      dependencies: [],
      externalWait: false,
      evidenceStatus: "profile_based",
      progress: "not_started",
      note: null,
    },
  ],
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("RoadmapWorkspace", () => {
  it("fails closed until the Skill Passport is ready", () => {
    render(<RoadmapWorkspace initialRoadmap={null} profileReady={false} />);
    expect(
      screen.getByRole("heading", {
        name: "First, give the planner a reliable starting point.",
      }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: /Complete my Skill Passport/u })
        .getAttribute("href"),
    ).toBe("/app/onboarding");
  });

  it("renders evidence boundaries and dependency-aware timing", () => {
    render(<RoadmapWorkspace initialRoadmap={roadmap} profileReady />);
    expect(screen.getByRole("heading", { name: roadmap.title })).toBeTruthy();
    expect(screen.getByText("30–60 days")).toBeTruthy();
    expect(screen.getByText("Framework only")).toBeTruthy();
    expect(screen.getByText("Days 1–3")).toBeTruthy();
    expect(screen.getByText("Built from your profile")).toBeTruthy();
  });

  it("saves progress and updates the progress ring", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          progress: { status: "completed", note: null },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    const user = userEvent.setup();
    render(<RoadmapWorkspace initialRoadmap={roadmap} profileReady />);
    await user.click(screen.getByRole("button", { name: "Complete" }));
    expect(await screen.findByLabelText("100% complete")).toBeTruthy();
    expect(globalThis.fetch).toHaveBeenCalledWith(
      `/api/roadmaps/${roadmap.id}/steps/${roadmap.steps[0]!.id}`,
      expect.objectContaining({ method: "PATCH", credentials: "same-origin" }),
    );
  });
});
