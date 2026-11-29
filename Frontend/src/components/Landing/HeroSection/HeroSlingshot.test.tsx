import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import firstSprite from "@/assets/birds/blue.svg?url";
import secondSprite from "@/assets/birds/bomb.svg?url";
import halSprite from "@/assets/birds/hal.svg?url";
import HeroSection from "./HeroSection";

let frameCallbacks: Map<number, FrameRequestCallback>;
let nextFrameId: number;
let reducedMotion = false;
let visibilityDescriptor: PropertyDescriptor | undefined;
let matchMediaDescriptor: PropertyDescriptor | undefined;
let requestAnimationFrameDescriptor: PropertyDescriptor | undefined;
let cancelAnimationFrameDescriptor: PropertyDescriptor | undefined;
let intersectionObserverDescriptor: PropertyDescriptor | undefined;
const motionListeners = new Set<(event: MediaQueryListEvent) => void>();

function createLayout(width: number, height: number): DOMRect {
  return {
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: width,
    bottom: height,
    width,
    height,
    toJSON: () => ({}),
  } as DOMRect;
}

let currentLayout = createLayout(1000, 600);

class MockIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = "0px";
  readonly thresholds = [0];

  private readonly callback: IntersectionObserverCallback;
  private target: Element | null = null;

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    observers.push(this);
  }

  notify(isIntersecting: boolean) {
    if (!this.target) throw new Error("Hero observer did not observe a target");
    const entry = {
      isIntersecting,
      intersectionRatio: isIntersecting ? 1 : 0,
      target: this.target,
      time: 0,
      rootBounds: null,
      boundingClientRect: currentLayout,
      intersectionRect: currentLayout,
    } as IntersectionObserverEntry;
    this.callback([entry], this);
  }

  observe(target: Element) {
    this.target = target;
  }

  unobserve() {}

  disconnect() {}

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

const observers: MockIntersectionObserver[] = [];

function setRandomSequence(...values: number[]) {
  const random = vi.spyOn(Math, "random");
  random.mockReset();
  for (const value of values) random.mockReturnValueOnce(value);
  random.mockReturnValue(0.5);
}

function renderHero() {
  const result = render(
    <HeroSection
      countdown={{ days: 10, hours: 5, minutes: 30, seconds: 45 }}
      isLoggedIn={false}
      onLogin={() => {}}
      onRegister={() => {}}
      onDashboard={() => {}}
    />,
  );
  expect(result.container.querySelector(".hero-slingshot")).not.toBeNull();
  return result;
}

function activateHero() {
  const observer = observers.at(-1);
  if (!observer) throw new Error("Hero did not register an intersection observer");
  act(() => observer.notify(true));
}

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    writable: true,
    value: state,
  });
  act(() => document.dispatchEvent(new Event("visibilitychange")));
}

function setReducedMotion(matches: boolean) {
  reducedMotion = matches;
  const event = { matches, media: "(prefers-reduced-motion: reduce)" } as MediaQueryListEvent;
  act(() => motionListeners.forEach((listener) => listener(event)));
}

function resizeOverlay(width: number, height: number) {
  currentLayout = createLayout(width, height);
}

function advanceTimers(milliseconds: number) {
  act(() => vi.advanceTimersByTime(milliseconds));
}

function frame(timestamp: number) {
  const callbacks = [...frameCallbacks.entries()];
  for (const [id] of callbacks) frameCallbacks.delete(id);
  // The first launch occurs at fake-time 2000; RAF timestamps share that clock.
  act(() => callbacks.forEach(([, callback]) => callback(timestamp + 2000)));
}

function activeFlight(container: HTMLElement) {
  return container.querySelector<HTMLElement>(".hero-flight");
}

function sendPointer(target: Element, type: string, x: number, y: number, pointerType = "mouse", pointerId = 1) {
  fireEvent(target, new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId, pointerType, isPrimary: true,
    clientX: x, clientY: y,
  }));
}

function sendTouch(target: Element, type: string, x: number, y: number, pointerId: number) {
  fireEvent(target, new PointerEvent(type, {
    bubbles: true, cancelable: true, pointerId, pointerType: "touch", isPrimary: pointerId === 1,
    button: 0, clientX: x, clientY: y,
  }));
}

function rotatedBounds(element: HTMLElement) {
  const size = Number.parseFloat(element.style.width);
  const left = Number.parseFloat(element.style.left);
  const top = Number.parseFloat(element.style.top);
  const rotationDegrees = Number.parseFloat(
    element.style.transform.match(/rotate\((-?\d+(?:\.\d+)?)deg\)/)?.[1] ?? "0",
  );
  const rotation = (Math.abs(rotationDegrees) * Math.PI) / 180;
  const halfExtent = (size / 2) * (Math.cos(rotation) + Math.sin(rotation));
  const centerX = left + size / 2;
  const centerY = top + size / 2;

  return {
    left: centerX - halfExtent,
    right: centerX + halfExtent,
    top: centerY - halfExtent,
    bottom: centerY + halfExtent,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  const fakeClockStart = Date.now();
  vi.spyOn(performance, "now").mockImplementation(() => Date.now() - fakeClockStart);
  observers.length = 0;
  motionListeners.clear();
  currentLayout = createLayout(1000, 600);
  reducedMotion = false;
  frameCallbacks = new Map();
  nextFrameId = 0;

  visibilityDescriptor = Object.getOwnPropertyDescriptor(document, "visibilityState");
  matchMediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");
  requestAnimationFrameDescriptor = Object.getOwnPropertyDescriptor(window, "requestAnimationFrame");
  cancelAnimationFrameDescriptor = Object.getOwnPropertyDescriptor(window, "cancelAnimationFrame");
  intersectionObserverDescriptor = Object.getOwnPropertyDescriptor(window, "IntersectionObserver");

  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    writable: true,
    value: "visible",
  });
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: () =>
      ({
        get matches() {
          return reducedMotion;
        },
        media: "(prefers-reduced-motion: reduce)",
        onchange: null,
        addEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) =>
          motionListeners.add(listener),
        removeEventListener: (_type: string, listener: (event: MediaQueryListEvent) => void) =>
          motionListeners.delete(listener),
        addListener: (listener: (event: MediaQueryListEvent) => void) =>
          motionListeners.add(listener),
        removeListener: (listener: (event: MediaQueryListEvent) => void) =>
          motionListeners.delete(listener),
        dispatchEvent: () => true,
      }) as MediaQueryList,
  });
  Object.defineProperty(window, "requestAnimationFrame", {
    configurable: true,
    writable: true,
    value: (callback: FrameRequestCallback) => {
      const id = ++nextFrameId;
      frameCallbacks.set(id, callback);
      return id;
    },
  });
  Object.defineProperty(window, "cancelAnimationFrame", {
    configurable: true,
    writable: true,
    value: (id: number) => frameCallbacks.delete(id),
  });
  Object.defineProperty(window, "IntersectionObserver", {
    configurable: true,
    writable: true,
    value: MockIntersectionObserver,
  });
  vi.spyOn(Math, "random").mockReturnValue(0.5);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    return this.classList.contains("hero-slingshot") ? currentLayout : new DOMRect();
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();

  const restore = (target: object, property: PropertyKey, descriptor?: PropertyDescriptor) => {
    if (descriptor) Object.defineProperty(target, property, descriptor);
    else Reflect.deleteProperty(target, property);
  };
  restore(document, "visibilityState", visibilityDescriptor);
  restore(window, "matchMedia", matchMediaDescriptor);
  restore(window, "requestAnimationFrame", requestAnimationFrameDescriptor);
  restore(window, "cancelAnimationFrame", cancelAnimationFrameDescriptor);
  restore(window, "IntersectionObserver", intersectionObserverDescriptor);
});

describe("HeroSlingshot", () => {
  it("aims with shrinking red dots, then follows the first dot with a normal trail", () => {
    const { container } = renderHero();
    activateHero();
    const hero = container.querySelector(".hero")!;
    setRandomSequence(0);
    sendPointer(hero, "pointerdown", 250, 300);
    sendPointer(hero, "pointermove", 150, 370);
    frame(-2000);

    const preview = Array.from(container.querySelectorAll<HTMLElement>(".hero-preview-dot"));
    expect(preview.length).toBeGreaterThan(3);
    const scales = preview.map((dot) => Number(dot.style.scale));
    expect(scales.every((scale, index) => index === 0 || scale < scales[index - 1])).toBe(true);
    const birdLayer = container.querySelector(".hero-slingshot");
    expect(preview.every((dot) => dot.parentElement === birdLayer)).toBe(true);
    const aimingBird = container.querySelector(".hero-aim-bird");
    expect(aimingBird?.parentElement).toBe(birdLayer);
    expect(aimingBird).toHaveAttribute("src", firstSprite);
    expect(aimingBird).toHaveStyle({ translate: "150px 370px" });

    sendPointer(hero, "pointerup", 150, 370);
    expect(container.querySelector(".hero-preview-dot")).toBeNull();
    frame(-1925);
    const flight = activeFlight(container)!;
    expect(flight.parentElement).toBe(birdLayer);
    const size = parseFloat(flight.style.width);
    const position = (element: HTMLElement) => {
      const [x, y] = element.style.translate.split(" ").map(parseFloat);
      return [x, y];
    };
    const [flightX, flightY] = position(flight);
    const [previewX, previewY] = position(preview[0]);
    expect(flightX + size / 2).toBeCloseTo(previewX);
    expect(flightY + size / 2).toBeCloseTo(previewY);
    expect(container.querySelector(".hero-trail-dot")).toBeInTheDocument();
  });

  it("uses Hal for a pointer launch when the catalog draw selects Hal", () => {
    const { container } = renderHero();
    activateHero();
    setRandomSequence(0.99);
    const hero = container.querySelector(".hero")!;
    sendPointer(hero, "pointerdown", 250, 300);
    sendPointer(hero, "pointermove", 150, 370);
    frame(-2000);
    expect(container.querySelector(".hero-aim-bird")).toHaveAttribute("src", halSprite);
    sendPointer(hero, "pointerup", 150, 370);
    frame(-1925);
    expect(activeFlight(container)?.querySelector("img")).toHaveAttribute("src", halSprite);
  });

  it("keeps a vertically launched bird alive above the hero until it comes back", () => {
    const { container } = renderHero();
    activateHero();
    const hero = container.querySelector(".hero")!;
    sendPointer(hero, "pointerdown", 500, 120);
    sendPointer(hero, "pointermove", 500, 300);
    sendPointer(hero, "pointerup", 500, 300);

    frame(-800);
    const bird = activeFlight(container)!;
    expect(parseFloat(bird.style.translate.split(" ")[1]) + parseFloat(bird.style.height)).toBeLessThan(0);
    frame(500);
    expect(activeFlight(container)).toBe(bird);
    expect(parseFloat(bird.style.translate.split(" ")[1])).toBeGreaterThan(0);
    frame(1200);
    expect(activeFlight(container)).toBeNull();
  });

  it("keeps the bird, preview, and launch origin at the maximum pull distance", () => {
    const { container } = renderHero();
    activateHero();
    const hero = container.querySelector(".hero")!;
    const readPosition = (selector: string) =>
      container.querySelector<HTMLElement>(selector)!.style.translate.split(" ").map(parseFloat);

    sendPointer(hero, "pointerdown", 500, 300);
    sendPointer(hero, "pointermove", 350, 500);
    frame(-2000);
    const [x, y] = readPosition(".hero-aim-bird");
    expect(Math.hypot(x - 500, y - 300)).toBeCloseTo(1250 / 7);
    const preview = readPosition(".hero-preview-dot");

    sendPointer(hero, "pointermove", 200, 700);
    frame(-2000);
    expect(readPosition(".hero-aim-bird")).toEqual([x, y]);
    expect(readPosition(".hero-preview-dot")).toEqual(preview);

    sendPointer(hero, "pointerup", 50, 900);
    frame(-2000);
    const bird = activeFlight(container)!;
    const halfSize = parseFloat(bird.style.width) / 2;
    const [launchX, launchY] = readPosition(".hero-flight");
    expect(launchX + halfSize).toBeCloseTo(x);
    expect(launchY + halfSize).toBeCloseTo(y);
  });

  it("ignores a touch swipe outside the marked area and exposes no launch button", () => {
    const { container, queryByRole } = renderHero();
    activateHero();
    const hero = container.querySelector(".hero")!;
    sendTouch(hero, "pointerdown", 300, 300, 1);
    sendTouch(hero, "pointermove", 300, 420, 1);
    sendTouch(hero, "pointerup", 300, 420, 1);
    frame(-2000);
    expect(container.querySelector(".hero-aim-bird")).toBeNull();
    expect(activeFlight(container)).toBeNull();

    expect(queryByRole("button", { name: "پرتاب پرنده" })).toBeNull();
  });

  it("does not launch from a single finger in the marked area", () => {
    const { container } = renderHero();
    activateHero();
    const zone = container.querySelector(".hero-touch-launch-zone");
    expect(zone).toBeInTheDocument();
    if (!zone) return;

    sendTouch(zone, "pointerdown", 300, 300, 1);
    sendTouch(zone, "pointermove", 200, 200, 1);
    frame(-2000);
    expect(container.querySelector(".hero-aim-bird")).toBeNull();
    sendTouch(zone, "pointerup", 200, 200, 1);
    expect(activeFlight(container)).toBeNull();
  });

  it("requires two touch contacts that both start in the marked area", () => {
    const { container } = renderHero();
    activateHero();
    const zone = container.querySelector(".hero-touch-launch-zone");
    expect(zone).toBeInTheDocument();
    if (!zone) return;
    const heroInner = container.querySelector(".hero-inner")!;

    sendTouch(zone, "pointerdown", 300, 300, 1);
    sendTouch(heroInner, "pointerdown", 500, 300, 2);
    sendTouch(zone, "pointermove", 200, 200, 1);
    frame(-2000);
    expect(container.querySelector(".hero-aim-bird")).toBeNull();

    sendTouch(zone, "pointerup", 200, 200, 1);
    sendTouch(heroInner, "pointerup", 500, 300, 2);
    expect(activeFlight(container)).toBeNull();
  });

  it("uses the first finger's latest position when the second finger joins", () => {
    const { container } = renderHero();
    activateHero();
    const zone = container.querySelector(".hero-touch-launch-zone");
    expect(zone).toBeInTheDocument();
    if (!zone) return;

    sendTouch(zone, "pointerdown", 300, 300, 1);
    sendTouch(zone, "pointermove", 200, 200, 1);
    sendTouch(zone, "pointerdown", 500, 300, 2);
    frame(-2000);

    expect(container.querySelector(".hero-aim-bird")).toHaveStyle({ translate: "350px 250px" });
    expect(container.querySelector(".hero-preview-dot")).toBeNull();

    sendTouch(zone, "pointermove", 180, 180, 1);
    sendTouch(zone, "pointermove", 480, 280, 2);
    frame(-2000);
    expect(container.querySelector(".hero-preview-dot")).toBeInTheDocument();
    sendTouch(zone, "pointerup", 480, 280, 2);
    frame(-1925);
    expect(activeFlight(container)).toBeInTheDocument();
    sendTouch(zone, "pointerup", 180, 180, 1);
  });

  it("does not launch when the two-finger midpoint stays under the minimum pull", () => {
    const { container } = renderHero();
    activateHero();
    const zone = container.querySelector(".hero-touch-launch-zone");
    expect(zone).toBeInTheDocument();
    if (!zone) return;

    sendTouch(zone, "pointerdown", 300, 300, 1);
    sendTouch(zone, "pointerdown", 500, 300, 2);
    sendTouch(zone, "pointermove", 304, 302, 1);
    sendTouch(zone, "pointermove", 504, 302, 2);
    frame(-2000);
    expect(container.querySelector(".hero-preview-dot")).toBeNull();

    sendTouch(zone, "pointerup", 504, 302, 2);
    sendTouch(zone, "pointerup", 304, 302, 1);
    frame(-1900);
    expect(activeFlight(container)).toBeNull();
  });

  it("keeps a mouse aim when an ordinary hero touch is cancelled", () => {
    const { container } = renderHero();
    activateHero();
    const hero = container.querySelector(".hero")!;

    sendTouch(hero, "pointerdown", 300, 300, 1);
    sendPointer(hero, "pointerdown", 600, 300, "mouse", 10);
    sendPointer(hero, "pointermove", 500, 350, "mouse", 10);
    sendTouch(hero, "pointercancel", 300, 300, 1);
    frame(-2000);
    expect(container.querySelector(".hero-aim-bird")).toHaveStyle({ translate: "500px 350px" });

    sendPointer(hero, "pointerup", 500, 350, "mouse", 10);
    frame(-1925);
    expect(container.querySelectorAll(".hero-flight")).toHaveLength(1);
  });

  it.each([1, 2])("aims from the second-down midpoint and launches once when finger %i lifts", (releasedPointer) => {
    const { container } = renderHero();
    activateHero();
    const zone = container.querySelector(".hero-touch-launch-zone");
    expect(zone).toBeInTheDocument();
    if (!zone) return;

    sendTouch(zone, "pointerdown", 300, 300, 1);
    sendTouch(zone, "pointerdown", 500, 300, 2);
    sendTouch(zone, "pointermove", 250, 250, 1);
    sendTouch(zone, "pointermove", 450, 250, 2);
    frame(-2000);

    expect(container.querySelector(".hero-aim-bird")).toHaveStyle({ translate: "350px 250px" });

    sendTouch(zone, "pointerup", releasedPointer === 1 ? 250 : 450, 250, releasedPointer);
    frame(-1925);
    expect(container.querySelectorAll(".hero-flight")).toHaveLength(1);
    expect(container.querySelector(".hero-preview-dot")).toBeNull();

    const heldPointer = releasedPointer === 1 ? 2 : 1;
    sendTouch(zone, "pointerdown", 550, 400, 3);
    sendTouch(zone, "pointermove", 350, 250, heldPointer);
    sendTouch(zone, "pointermove", 350, 250, 3);
    sendTouch(zone, "pointerup", 350, 250, heldPointer);
    sendTouch(zone, "pointerup", 350, 250, 3);
    frame(-1900);

    expect(container.querySelectorAll(".hero-flight")).toHaveLength(1);
  });

  it.each(["pointercancel", "lostpointercapture", "blur", "visibility"] as const)(
    "cancels two-finger aiming on %s without launching",
    (cancellation) => {
      const { container } = renderHero();
      activateHero();
      const zone = container.querySelector(".hero-touch-launch-zone");
      expect(zone).toBeInTheDocument();
      if (!zone) return;
      sendTouch(zone, "pointerdown", 300, 300, 1);
      sendTouch(zone, "pointerdown", 500, 300, 2);
      sendTouch(zone, "pointermove", 250, 250, 1);
      sendTouch(zone, "pointermove", 450, 250, 2);
      frame(-2000);
      expect(container.querySelector(".hero-aim-bird")).toBeInTheDocument();

      if (cancellation === "pointercancel") sendTouch(zone, cancellation, 250, 250, 1);
      else if (cancellation === "lostpointercapture") sendTouch(zone, cancellation, 250, 250, 1);
      else if (cancellation === "blur") fireEvent.blur(window);
      else setVisibility("hidden");

      expect(container.querySelector(".hero-aim-bird")).toBeNull();
      sendTouch(zone, "pointerup", 250, 250, 1);
      sendTouch(zone, "pointerup", 450, 250, 2);
      frame(-1900);
      expect(activeFlight(container)).toBeNull();

      if (cancellation === "visibility") setVisibility("visible");
      sendTouch(zone, "pointerdown", 300, 300, 3);
      sendTouch(zone, "pointerdown", 500, 300, 4);
      sendTouch(zone, "pointermove", 250, 250, 3);
      sendTouch(zone, "pointermove", 450, 250, 4);
      frame(-2000);
      expect(container.querySelector(".hero-aim-bird")).toBeInTheDocument();
      sendTouch(zone, "pointerup", 250, 250, 3);
      frame(-1925);
      expect(container.querySelectorAll(".hero-flight")).toHaveLength(1);
      sendTouch(zone, "pointerup", 450, 250, 4);
    },
  );

  it("cancels aiming on Escape and leaves registration interactions alone", () => {
    const { container, getByRole } = renderHero();
    activateHero();
    const hero = container.querySelector(".hero")!;
    const register = getByRole("button", { name: "ثبت‌نام در مسابقه" });
    sendPointer(register, "pointerdown", 300, 200);
    sendPointer(hero, "pointermove", 400, 300);
    frame(-2000);
    expect(container.querySelector(".hero-preview-dot")).toBeNull();

    sendPointer(hero, "pointerdown", 300, 200);
    sendPointer(hero, "pointermove", 400, 300);
    frame(-2000);
    expect(container.querySelector(".hero-preview-dot")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(container.querySelector(".hero-preview-dot")).toBeNull();
    sendPointer(hero, "pointerup", 400, 300);
    frame(-1900);
    expect(activeFlight(container)).toBeNull();
  });

  it.each([
    [0, 33, 25], [1, 59, 45], [2, 51, 38], [3, 62, 46],
    [4, 92, 69], [5, 57, 43], [6, 40, 30], [7, 79, 59],
    [8, 62, 46],
  ])("sizes catalog entry %i at each hero width", (index, laptop, phone) => {
    for (const [width, expected] of [[1366, laptop], [390, phone]]) {
      resizeOverlay(width, 700);
      setRandomSequence(0.1, 0.1, (index + 0.5) / 9);
      const { container, unmount } = renderHero();
      activateHero();
      advanceTimers(2000);
      expect(activeFlight(container)).toHaveStyle({
        width: `${expected}px`,
        height: `${expected}px`,
      });
      unmount();
    }
  });

  it.each([
    [0, firstSprite],
    [0.2, secondSprite],
    [0.99, halSprite],
  ])("selects the pool sprite at the deterministic random draw %s", (spriteDraw, expectedSprite) => {
    setRandomSequence(0.1, 0.1, spriteDraw, 0.5);
    const { container } = renderHero();
    activateHero();
    advanceTimers(2000);

    expect(activeFlight(container)?.querySelector("img")).toHaveAttribute("src", expectedSprite);
  });

  it("varies entry height and path length for the same route, sprite, and duration", () => {
    const launch = (pathRandom: number) => {
      setRandomSequence(0.1, 0.1, 0.1, 0.5, pathRandom, pathRandom);
      const { container, unmount } = renderHero();
      activateHero();
      advanceTimers(2000);
      const initialY = Number.parseFloat(activeFlight(container)!.style.top);
      let previous = { x: Number.parseFloat(activeFlight(container)!.style.left), y: initialY };
      let distance = 0;
      let midY = initialY;
      for (let timestamp = 0; timestamp <= 1000; timestamp += 100) {
        frame(timestamp);
        const flight = activeFlight(container)!;
        const current = {
          x: Number.parseFloat(flight.style.left),
          y: Number.parseFloat(flight.style.top),
        };
        distance += Math.hypot(current.x - previous.x, current.y - previous.y);
        previous = current;
        if (timestamp === 500) midY = current.y;
      }
      unmount();
      return { initialY, midY, distance };
    };

    const shallow = launch(0.1);
    const steep = launch(0.9);
    expect(Math.abs(shallow.initialY - steep.initialY)).toBeGreaterThan(40);
    expect(Math.abs(shallow.midY - steep.midY)).toBeGreaterThan(10);
    expect(Math.abs(shallow.distance - steep.distance)).toBeGreaterThan(10);
  });

  it("starts upward at the shortest tablet-height bottom-route extrema", () => {
    setRandomSequence(0.9, 0.9, 0.55, 0.5, 0, 0, 0.5);
    resizeOverlay(1152, 701);
    const { container } = renderHero();
    activateHero();
    advanceTimers(2000);
    const initialY = Number.parseFloat(activeFlight(container)!.style.top);
    frame(0);
    frame(100);
    expect(activeFlight(container)).toHaveAttribute("data-exit", "bottom");
    expect(Number.parseFloat(activeFlight(container)!.style.top)).toBeLessThan(initialY);
  });

  it("keeps the Mighty Eagle inside the horizontal bounds at descending bottom contact", () => {
    setRandomSequence(0.1, 0.9, 0.55, 0.99, 0.99, 0, 0);
    resizeOverlay(320, 701);
    const { container } = renderHero();
    activateHero();
    advanceTimers(2000);
    expect(activeFlight(container)).toHaveAttribute("data-exit", "bottom");

    let checkedContact = false;
    for (let timestamp = 0; timestamp <= 1480; timestamp += 20) {
      frame(timestamp);
      const flight = activeFlight(container);
      if (!flight) break;
      const bounds = rotatedBounds(flight);
      if (bounds.top <= 701 && bounds.bottom > 701) {
        checkedContact = true;
        expect(bounds.left).toBeGreaterThanOrEqual(0);
        expect(bounds.right).toBeLessThanOrEqual(320);
      }
    }
    expect(checkedContact).toBe(true);
  });

  it.each([
    { entry: "left", exit: "side", entryRandom: 0.1, exitRandom: 0.1, width: 1152, height: 828 },
    { entry: "left", exit: "bottom", entryRandom: 0.1, exitRandom: 0.9, width: 1152, height: 828 },
    { entry: "right", exit: "side", entryRandom: 0.9, exitRandom: 0.1, width: 1152, height: 828 },
    { entry: "right", exit: "bottom", entryRandom: 0.9, exitRandom: 0.9, width: 1152, height: 828 },
    { entry: "right", exit: "bottom", entryRandom: 0.9, exitRandom: 0.9, width: 1152, height: 701 },
    { entry: "left", exit: "side", entryRandom: 0.1, exitRandom: 0.1, width: 375, height: 780 },
    { entry: "left", exit: "bottom", entryRandom: 0.1, exitRandom: 0.9, width: 375, height: 780 },
    { entry: "right", exit: "side", entryRandom: 0.9, exitRandom: 0.1, width: 375, height: 780 },
    { entry: "right", exit: "bottom", entryRandom: 0.9, exitRandom: 0.9, width: 375, height: 780 },
    { entry: "left", exit: "bottom", entryRandom: 0.1, exitRandom: 0.9, width: 120, height: 780, targetRandom: 0 },
    { entry: "left", exit: "bottom", expectedExit: "side", entryRandom: 0.1, exitRandom: 0.9, width: 80, height: 780, targetRandom: 0 },
    ...[1366, 390, 320, 280, 180].flatMap((width) => [
      { entry: "left", exit: "side", entryRandom: 0.1, exitRandom: 0.1, width, height: 780, targetRandom: 0.5 },
      { entry: "left", exit: "bottom", entryRandom: 0.1, exitRandom: 0.9, width, height: 780, targetRandom: 0 },
      { entry: "left", exit: "bottom", entryRandom: 0.1, exitRandom: 0.9, width, height: 780, targetRandom: 1 },
      { entry: "right", exit: "side", entryRandom: 0.9, exitRandom: 0.1, width, height: 780, targetRandom: 0.5 },
      { entry: "right", exit: "bottom", entryRandom: 0.9, exitRandom: 0.9, width, height: 780, targetRandom: 0 },
      { entry: "right", exit: "bottom", entryRandom: 0.9, exitRandom: 0.9, width, height: 780, targetRandom: 1 },
    ]),
  ] as Array<{
    entry: string;
    exit: string;
    expectedExit?: string;
    entryRandom: number;
    exitRandom: number;
    width: number;
    height: number;
    targetRandom?: number;
  }>)(
    "flies from the physical $entry and exits through the $exit at $width×$height",
    ({ entry, exit, expectedExit = exit, entryRandom, exitRandom, width, height, targetRandom = 0.5 }) => {
      setRandomSequence(entryRandom, exitRandom, 0.55, 0.5, 0.5, 0.5, targetRandom);
      resizeOverlay(width, height);
      const { container } = renderHero();
      const hero = container.querySelector(".hero");
      const heroInner = container.querySelector(".hero-inner");
      const overlay = hero?.lastElementChild;
      expect(overlay).toHaveClass("hero-slingshot");
      expect(overlay?.parentElement).toBe(hero);
      expect(heroInner?.contains(overlay ?? null)).toBe(false);

      expect(overlay).toHaveAttribute("aria-hidden", "true");
      activateHero();

      advanceTimers(1999);
      expect(activeFlight(container)).toBeNull();
      advanceTimers(1);

      const flight = activeFlight(container);
      expect(flight).not.toBeNull();
      expect(flight).toHaveAttribute("data-entry", entry);
      expect(flight).toHaveAttribute("data-exit", expectedExit);

      const spriteWidth = Number.parseFloat(flight!.style.width);
      const initialX = Number.parseFloat(flight!.style.left);
      const initialY = Number.parseFloat(flight!.style.top);
      if (entry === "left") {
        expect(initialX).toBeLessThanOrEqual(-spriteWidth);
      } else {
        expect(initialX).toBeGreaterThanOrEqual(width);
      }
      const originBounds = rotatedBounds(flight!);

      frame(0);
      frame(100);
      const movingFlight = activeFlight(container)!;
      const movingX = Number.parseFloat(movingFlight.style.left);
      const movingY = Number.parseFloat(movingFlight.style.top);
      expect(entry === "left" ? movingX : -movingX).toBeGreaterThan(
        entry === "left" ? initialX : -initialX,
      );
      expect(movingY).toBeLessThan(initialY);

      if (expectedExit === "bottom") {
        for (let timestamp = 120; timestamp <= 1260; timestamp += 20) {
          frame(timestamp);
          const bounds = rotatedBounds(activeFlight(container)!);
          if (bounds.top <= height && bounds.bottom > height) {
            expect(bounds.left).toBeGreaterThanOrEqual(0);
            expect(bounds.right).toBeLessThanOrEqual(width);
          }
        }
      }

      frame(1260);
      const nearExit = activeFlight(container)!;
      const bodyBounds = rotatedBounds(nearExit);
      if (expectedExit === "side") {
        if (entry === "left") expect(bodyBounds.left).toBeGreaterThan(width);
        else expect(bodyBounds.right).toBeLessThan(0);
        expect(bodyBounds.top).toBeGreaterThan(0);
        expect(bodyBounds.bottom).toBeLessThan(height);
      } else {
        expect(bodyBounds.top).toBeGreaterThan(height);
        expect(bodyBounds.left).toBeGreaterThan(0);
        expect(bodyBounds.right).toBeLessThan(width);
      }
      if (entry === "left") expect(originBounds.right).toBeLessThanOrEqual(0);
      else expect(originBounds.left).toBeGreaterThanOrEqual(width);
      frame(1301);
      expect(activeFlight(container)).toBeNull();
    },
  );

  it("uses a regular one-to-three-second gap between later launches", () => {
    const { container } = renderHero();
    activateHero();

    advanceTimers(2000);
    expect(activeFlight(container)).not.toBeNull();
    frame(0);
    frame(1301);
    expect(activeFlight(container)).toBeNull();

    advanceTimers(1999);
    frame(1700);
    expect(activeFlight(container)).toBeNull();
    advanceTimers(1);
    expect(activeFlight(container)).not.toBeNull();
  });

  it.each([
    ["left", 0.1, 1],
    ["right", 0.9, -1],
  ] as const)("faces the selected sprite toward travel for a %s-origin launch", (entry, entryRandom, direction) => {
    setRandomSequence(entryRandom, 0.1, 0.2, 0.5, 0.5);
    const { container } = renderHero();
    activateHero();
    advanceTimers(2000);

    const flight = activeFlight(container)!;
    const image = flight.querySelector("img")!;
    expect(image).toHaveAttribute("src", secondSprite);
    expect(image.style.transform).toBe("");
    const wrapperDirection = flight.style.transform.startsWith("scaleX(-1)") ? -1 : 1;
    expect(wrapperDirection).toBe(direction);
    expect(flight).toHaveAttribute("data-entry", entry);
  });

  it("uses the overlay's current physical dimensions when a launch starts", () => {
    setRandomSequence(0.9, 0.1, 0.1, 0.5, 0.5);
    const { container } = renderHero();
    activateHero();

    advanceTimers(1999);
    resizeOverlay(500, 300);
    advanceTimers(1);

    const flight = activeFlight(container)!;
    expect(flight).toHaveAttribute("data-entry", "right");
    expect(rotatedBounds(flight).left).toBeGreaterThanOrEqual(500);
    expect(Number.parseFloat(flight.style.top)).toBeCloseTo(198, 10);
  });

  it("keeps scheduling after a zero-size measurement and fits a later launch", () => {
    setRandomSequence(0.5, 0.5, 0.9, 0.1, 0.1, 0.5, 0.5);
    resizeOverlay(0, 0);
    const { container } = renderHero();
    activateHero();

    advanceTimers(2000);
    expect(activeFlight(container)).toBeNull();
    resizeOverlay(500, 300);
    advanceTimers(1999);
    expect(activeFlight(container)).toBeNull();
    advanceTimers(1);

    const flight = activeFlight(container)!;
    expect(rotatedBounds(flight).left).toBeGreaterThanOrEqual(500);
    expect(Number.parseFloat(flight.style.top)).toBeCloseTo(198, 10);
  });

  it("does not queue another RAF when a later launch timer fires first", () => {
    const { unmount } = renderHero();
    activateHero();
    advanceTimers(2000);
    expect(frameCallbacks.size).toBe(1);
    advanceTimers(4000);
    expect(frameCallbacks.size).toBe(1);
    unmount();
    expect(frameCallbacks.size).toBe(0);
  });

  it("starts a second copy without replacing the first flight", () => {
    setRandomSequence(...Array.from({ length: 40 }, () => 0));
    const { container, unmount } = renderHero();
    activateHero();
    advanceTimers(2000);
    frame(0);
    frame(500);
    const first = activeFlight(container)!;
    expect(first).toHaveAttribute("data-flight-id", "0");
    advanceTimers(550);
    frame(550);
    const flights = [...container.querySelectorAll<HTMLElement>(".hero-flight")];
    expect(flights).toHaveLength(2);
    expect(flights[0]).toBe(first);
    expect(flights[0].querySelector("img")?.src).toBe(flights[1].querySelector("img")?.src);
    expect(flights[1]).toHaveAttribute("data-flight-id", "1");
    frame(1200);
    expect(container.querySelectorAll(".hero-flight")).toHaveLength(1);
    expect(container.contains(first)).toBe(false);
    advanceTimers(4000);
    unmount();
    expect(frameCallbacks.size).toBe(0);
  });

  it("expires an older flight's trail while retaining the newer flight's trail", () => {
    setRandomSequence(...Array.from({ length: 40 }, () => 0));
    const { container } = renderHero();
    activateHero();
    advanceTimers(2000);
    frame(0);
    frame(100);
    advanceTimers(550);
    frame(650);
    frame(1500);
    const oldFlightDots = container.querySelectorAll('.hero-trail-dot[data-flight-id="0"]');
    const newFlightDots = container.querySelectorAll('.hero-trail-dot[data-flight-id="1"]');
    expect(oldFlightDots).toHaveLength(0);
    expect(newFlightDots.length).toBeGreaterThan(0);
  });

  it("samples live tail dots for both flights when RAF resumes after the first bird exits", () => {
    setRandomSequence(...Array.from({ length: 40 }, () => 0));
    const { container } = renderHero();
    activateHero();
    advanceTimers(3100);

    frame(1400); // RAF resumes at 3400, after launches at 2000, 2550 and 3100.

    const flights = [...container.querySelectorAll<HTMLElement>(".hero-flight")];
    expect(flights.map((flight) => flight.dataset.flightId)).toEqual(["1", "2"]);
    expect(container.querySelector('[data-flight-id="0"].hero-flight')).toBeNull();
    expect(container.querySelectorAll('.hero-trail-dot[data-flight-id="0"]').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('.hero-trail-dot[data-flight-id="1"]').length).toBeGreaterThan(0);
  });

  it("does not render a stale flight or resurrect its expired trail when RAF resumes", () => {
    setRandomSequence(...Array.from({ length: 7 }, () => 0), 0.75, 0.75);
    const { container } = renderHero();
    activateHero();
    advanceTimers(2000);
    expect(container.querySelectorAll(".hero-flight")).toHaveLength(1);
    advanceTimers(2500);
    expect(frameCallbacks.size).toBe(1);
    frame(2500);

    expect([...container.querySelectorAll<HTMLElement>(".hero-flight")].map((flight) => flight.dataset.flightId)).toEqual(["1"]);
    expect(container.querySelectorAll(".hero-trail-dot")).toHaveLength(0);
  });

  it("clears the active bird and trail on exit and waits two seconds after re-entry", () => {
    setRandomSequence(...Array.from({ length: 40 }, () => 0));
    const { container } = renderHero();
    activateHero();

    advanceTimers(2000);
    advanceTimers(550);
    frame(650);
    expect(container.querySelectorAll(".hero-flight")).toHaveLength(2);
    expect(container.querySelectorAll(".hero-trail-dot").length).toBeGreaterThan(0);

    const observer = observers.at(-1)!;
    act(() => observer.notify(false));
    expect(container.querySelectorAll(".hero-flight")).toHaveLength(0);
    expect(container.querySelectorAll(".hero-trail-dot")).toHaveLength(0);
    expect(frameCallbacks.size).toBe(0);

    advanceTimers(5000);
    expect(container.querySelectorAll(".hero-flight")).toHaveLength(0);
    act(() => observer.notify(true));
    advanceTimers(1999);
    expect(activeFlight(container)).toBeNull();
    advanceTimers(1);
    expect(activeFlight(container)).not.toBeNull();
  });

  it("clears overlapping flights and trails on unmount", () => {
    setRandomSequence(...Array.from({ length: 40 }, () => 0));
    const { container, unmount } = renderHero();
    activateHero();
    advanceTimers(2000);
    advanceTimers(550);
    frame(650);
    expect(container.querySelectorAll(".hero-flight")).toHaveLength(2);
    expect(container.querySelectorAll(".hero-trail-dot").length).toBeGreaterThan(0);
    expect(frameCallbacks.size).toBe(1);
    expect(vi.getTimerCount()).toBe(1);

    unmount();

    expect(frameCallbacks.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(["hidden tab", "reduced motion"] as const)(
    "suppresses launches, clears overlapping flights and trails, and restarts the delay when %s is enabled",
    (preference) => {
      setRandomSequence(...Array.from({ length: 40 }, () => 0));
      const { container } = renderHero();
      activateHero();

      advanceTimers(2000);
      advanceTimers(550);
      frame(650);
      expect(container.querySelectorAll(".hero-flight")).toHaveLength(2);
      expect(container.querySelectorAll(".hero-trail-dot").length).toBeGreaterThan(0);

      if (preference === "hidden tab") setVisibility("hidden");
      else setReducedMotion(true);

      expect(activeFlight(container)).toBeNull();
      expect(container.querySelectorAll(".hero-trail-dot")).toHaveLength(0);
      advanceTimers(5000);
      expect(activeFlight(container)).toBeNull();

      if (preference === "hidden tab") setVisibility("visible");
      else setReducedMotion(false);
      advanceTimers(1999);
      expect(activeFlight(container)).toBeNull();
      advanceTimers(1);
      expect(activeFlight(container)).not.toBeNull();
    },
  );

  it("fades and removes trail dots shortly after the bird exits", () => {
    const { container } = renderHero();
    activateHero();
    advanceTimers(2000);

    frame(0);
    frame(100);
    const firstTrailDot = container.querySelector<HTMLElement>(".hero-trail-dot")!;
    const firstTrailPosition = `${firstTrailDot.style.left}|${firstTrailDot.style.top}`;
    const initialOpacity = Number.parseFloat(firstTrailDot.style.opacity);
    expect(initialOpacity).toBeGreaterThan(0);

    frame(300);
    const sameTrailDot = Array.from(
      container.querySelectorAll<HTMLElement>(".hero-trail-dot"),
    ).find((dot) => `${dot.style.left}|${dot.style.top}` === firstTrailPosition);
    expect(Number.parseFloat(sameTrailDot!.style.opacity)).toBeLessThan(initialOpacity);

    frame(1301);
    expect(activeFlight(container)).toBeNull();
    expect(container.querySelectorAll(".hero-trail-dot").length).toBeGreaterThan(0);

    frame(1900);
    expect(container.querySelectorAll(".hero-trail-dot")).toHaveLength(0);
  });
});
