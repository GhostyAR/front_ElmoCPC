import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useResponsiveSidebar } from "./useResponsiveSidebar";

function createMediaQuery(initialMatches: boolean) {
  let matches = initialMatches;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const query = {
    get matches() {
      return matches;
    },
    addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.add(listener);
    },
    removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.delete(listener);
    },
  } as unknown as MediaQueryList;

  return {
    query,
    setMatches(next: boolean) {
      matches = next;
      const event = { matches } as MediaQueryListEvent;
      listeners.forEach((listener) => listener(event));
    },
  };
}

afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
});

describe("responsive sidebar", () => {
  it("starts compact, syncs across the breakpoint, and restores Escape control after dialogs close", async () => {
    const media = createMediaQuery(true);
    vi.stubGlobal("matchMedia", vi.fn(() => media.query));

    const { result } = renderHook(() => useResponsiveSidebar("sidebar-toggle"));
    expect(result.current.isCompact).toBe(true);
    expect(result.current.sidebarOpen).toBe(false);

    act(() => media.setMatches(false));
    expect(result.current.isCompact).toBe(false);
    expect(result.current.sidebarOpen).toBe(true);

    act(() => media.setMatches(true));
    expect(result.current.isCompact).toBe(true);
    expect(result.current.sidebarOpen).toBe(false);

    act(() => result.current.setSidebarOpen(true));
    const toggle = document.createElement("button");
    toggle.id = "sidebar-toggle";
    document.body.append(toggle);
    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    document.body.append(dialog);

    act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(result.current.sidebarOpen).toBe(true);

    dialog.remove();
    act(() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(result.current.sidebarOpen).toBe(false);
    await waitFor(() => expect(document.activeElement).toBe(toggle));
  });
});
