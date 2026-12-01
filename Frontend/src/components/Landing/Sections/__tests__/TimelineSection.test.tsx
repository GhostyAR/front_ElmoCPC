import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TimelineSection from "../TimelineSection";
import { getTimelineMarker } from "../timelineMarkers";

describe("Landing timetable markers", () => {
  afterEach(() => vi.useRealTimers());

  it("marks the registration deadline complete once 15 Azar has ended in Tehran", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-06T20:30:00Z"));
    render(<TimelineSection />);

    const deadline = screen.getByRole("heading", { name: "پایان مهلت ثبت‌نام" }).closest("li");
    expect(deadline).toHaveClass("is-done");
  });

  it.each([
    ["2026-12-11T07:59:00+03:30", "upcoming"],
    ["2026-12-11T08:00:00+03:30", "active"],
    ["2026-12-11T13:00:00+03:30", "done"],
  ])("shows the contest status at %s in Tehran", (now, status) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(now));
    render(<TimelineSection />);

    const contest = screen.getByRole("heading", { name: "روز برگزاری مسابقه" }).closest("li");
    expect(contest).toHaveClass(`is-${status}`);
  });

  it("renders a decorative 48px square marker on each of the six events", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T08:00:00+03:30"));
    render(<TimelineSection />);

    const events = screen.getAllByRole("listitem");
    const expectedMarkers = [
      /normal_pig_defeated\.webp$/,
      /red\.svg(?:\?url)?$/,
      /normal_pig\.webp$/,
      /old_pig\.webp$/,
      /king_pig\.webp$/,
      /egg\.webp$/,
    ];

    expect(events).toHaveLength(expectedMarkers.length);
    events.forEach((event, index) => {
      const image = within(event).getByAltText("");

      expect(image.getAttribute("src")).toMatch(expectedMarkers[index]);
      expect(image).toHaveAttribute("width", "48");
      expect(image).toHaveAttribute("height", "48");
    });
  });

  it.each(["normal", "old", "king"] as const)(
    "uses Red while the %s pig event is active and defeated art once it ends",
    (role) => {
      expect(getTimelineMarker("active", role)).toMatch(/red\.svg(?:\?url)?$/);
      expect(getTimelineMarker("done", role)).toMatch(new RegExp(`${role}_pig_defeated\\.webp$`));
    },
  );

  it.each(["upcoming", "active", "done"] as const)(
    "uses Egg when the closing ceremony is %s",
    (status) => {
      expect(getTimelineMarker(status, "egg")).toMatch(/egg\.webp$/);
    },
  );
});
