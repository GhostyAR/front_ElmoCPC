import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

const COMPACT_SIDEBAR_QUERY = "(max-width: 900px)";

export function isCompactViewport() {
  if (typeof window === "undefined") return false;
  return window.matchMedia
    ? window.matchMedia(COMPACT_SIDEBAR_QUERY).matches
    : window.innerWidth <= 900;
}

interface ResponsiveSidebarState {
  isCompact: boolean;
  sidebarOpen: boolean;
  setSidebarOpen: Dispatch<SetStateAction<boolean>>;
}

export function useResponsiveSidebar(toggleId: string): ResponsiveSidebarState {
  const [isCompact, setIsCompact] = useState(isCompactViewport);
  const [sidebarOpen, setSidebarOpen] = useState(() => !isCompactViewport());

  useEffect(() => {
    const query = window.matchMedia?.(COMPACT_SIDEBAR_QUERY);
    if (!query) return;

    const syncBreakpoint = (event: MediaQueryListEvent) => {
      setIsCompact(event.matches);
      setSidebarOpen(!event.matches);
    };

    query.addEventListener("change", syncBreakpoint);
    return () => query.removeEventListener("change", syncBreakpoint);
  }, []);

  useEffect(() => {
    if (!isCompact || !sidebarOpen) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      const dialogIsOpen = document.querySelector(
        '.modal-overlay:not([hidden]), [role="dialog"][aria-modal="true"]',
      );
      if (event.key !== "Escape" || event.defaultPrevented || dialogIsOpen) return;

      setSidebarOpen(false);
      window.requestAnimationFrame(() => {
        document.getElementById(toggleId)?.focus();
      });
    };

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [isCompact, sidebarOpen, toggleId]);

  return { isCompact, sidebarOpen, setSidebarOpen };
}
