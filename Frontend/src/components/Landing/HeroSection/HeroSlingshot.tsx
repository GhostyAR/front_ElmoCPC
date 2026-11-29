import spriteBlue from "@/assets/birds/blue.svg?url";
import spriteBomb from "@/assets/birds/bomb.svg?url";
import spriteChuck from "@/assets/birds/chuck.svg?url";
import spriteMatilda from "@/assets/birds/matilda.svg?url";
import spriteMightyEagle from "@/assets/birds/mighty_eagle.svg?url";
import spriteRed from "@/assets/birds/red.svg?url";
import spriteStella from "@/assets/birds/stella.svg?url";
import spriteTerence from "@/assets/birds/terence.svg?url";
import spriteHal from "@/assets/birds/hal.svg?url";
import { useEffect, useRef, useState } from "react";

type EntrySide = "left" | "right";
type ExitSide = "side" | "bottom";

interface FlightPlan {
  entry: EntrySide;
  exit: ExitSide;
  image: string;
  size: number;
  durationMs: number;
  x0: number;
  y0: number;
  vx: number;
  vy: number;
  gravity: number;
  manual?: boolean;
}

interface Point {
  x: number;
  y: number;
}

interface BirdSprite {
  image: string;
  size: number;
}

interface AimSource {
  anchor: Point;
  sprite: BirdSprite;
}

interface Drag extends AimSource {
  pointerId: number;
}

interface TouchContact {
  point: Point;
  launchZone: HTMLElement | null;
}

interface TouchDrag extends AimSource {
  pointerIds: [number, number];
}

interface Aim {
  position: Point;
  sprite: BirdSprite;
  plan: FlightPlan | null;
}

interface FlightView extends FlightPlan {
  id: number;
  x: number;
  y: number;
  pitch: number;
}

interface TrailDot {
  id: number;
  flightId: number;
  x: number;
  y: number;
  createdAt: number;
  opacity: number;
}

const FIRST_LAUNCH_DELAY_MS = 2000;
const MIN_LAUNCH_INTERVAL_MS = 1000;
const LAUNCH_INTERVAL_RANGE_MS = 2000;
const SHORT_LAUNCH_INTERVAL_MS = 550;
const SHORT_LAUNCH_INTERVAL_RANGE_MS = 400;
const TRAIL_SAMPLE_INTERVAL_MS = 75;
const TRAIL_LIFETIME_MS = 520;
const MAX_TRAIL_DOTS = 14;
const MAX_PITCH_DEGREES = 14;
const TERMINAL_CLEARANCE_MS = 40;
const MIN_PULL_PX = 8;
const SPEED_PER_PULL_PX = 7;
const MAX_PULL_PX = 1250 / SPEED_PER_PULL_PX;
const MANUAL_GRAVITY = 950;
const INTERACTIVE_TARGET = "a, button, input, textarea, select, label, [contenteditable], [tabindex], [role='button'], [role='link']";

interface ActiveFlight {
  id: number;
  plan: FlightPlan;
  startedAt: number;
  nextTrailSampleAt: number;
}

function getLaunchDelayMs() {
  const shortGap = Math.random() < 0.25;
  const spread = Math.random();
  return shortGap
    ? SHORT_LAUNCH_INTERVAL_MS + spread * SHORT_LAUNCH_INTERVAL_RANGE_MS
    : MIN_LAUNCH_INTERVAL_MS + spread * LAUNCH_INTERVAL_RANGE_MS;
}

const SPRITES = [
  { image: spriteBlue, bmu: 75 },
  { image: spriteBomb, bmu: 135 },
  { image: spriteChuck, bmu: 115 },
  { image: spriteMatilda, bmu: 140 },
  { image: spriteMightyEagle, bmu: 210 },
  { image: spriteRed, bmu: 130 },
  { image: spriteStella, bmu: 90 },
  { image: spriteTerence, bmu: 180 },
  { image: spriteHal, bmu: 140 },
] as const;

function randomBird(width: number): BirdSprite {
  const sprite = SPRITES[Math.floor(Math.random() * SPRITES.length)] ?? SPRITES[0];
  const baseSize = width < 768 ? 33 : 44;
  return { image: sprite.image, size: Math.round((baseSize * sprite.bmu) / 100) };
}

function getAim(bounds: DOMRect, drag: AimSource, pointer: Point): Aim {
  const { anchor, sprite } = drag;
  const dx = pointer.x - anchor.x;
  const dy = pointer.y - anchor.y;
  const distance = Math.hypot(dx, dy);
  const pull = distance > MAX_PULL_PX
    ? { x: (dx / distance) * MAX_PULL_PX, y: (dy / distance) * MAX_PULL_PX }
    : { x: dx, y: dy };
  const position = { x: anchor.x - bounds.left + pull.x, y: anchor.y - bounds.top + pull.y };
  const plan = distance >= MIN_PULL_PX ? createManualFlight(bounds, position, pull, sprite) : null;
  return { position, sprite, plan };
}

function createManualFlight(bounds: DOMRect, position: Point, pull: Point, sprite: BirdSprite): FlightPlan | null {
  const vx = -pull.x * SPEED_PER_PULL_PX;
  const vy = -pull.y * SPEED_PER_PULL_PX;
  const { x, y } = position;
  const clearance = sprite.size * Math.SQRT1_2;
  const sideTime = vx > 0 ? (bounds.width + clearance - x) / vx
    : vx < 0 ? (-clearance - x) / vx
    : Infinity;
  const bottomDiscriminant = vy ** 2 + 2 * MANUAL_GRAVITY * (bounds.height + clearance - y);
  // The later root is the downward crossing. A bird above the hero can still return.
  const bottomTime = bottomDiscriminant >= 0
    ? (-vy + Math.sqrt(bottomDiscriminant)) / MANUAL_GRAVITY
    : 0;
  const durationMs = Math.min(sideTime, bottomTime) * 1000;
  if (durationMs <= 0) return null;

  return {
    ...sprite,
    entry: vx < 0 ? "right" : "left",
    exit: sideTime < bottomTime ? "side" : "bottom",
    durationMs,
    x0: x - sprite.size / 2,
    y0: y - sprite.size / 2,
    vx,
    vy,
    gravity: MANUAL_GRAVITY,
    manual: true,
  };
}

function positionAt(plan: FlightPlan, elapsedMs: number) {
  const elapsedSeconds = elapsedMs / 1000;
  const y = plan.y0 + plan.vy * elapsedSeconds + 0.5 * plan.gravity * elapsedSeconds ** 2;
  const verticalVelocity = plan.vy + plan.gravity * elapsedSeconds;
  const pitch = Math.max(
    -MAX_PITCH_DEGREES,
    Math.min(
      MAX_PITCH_DEGREES,
      (Math.atan2(verticalVelocity, Math.abs(plan.vx)) * 180) / Math.PI,
    ),
  );

  return {
    x: plan.x0 + plan.vx * elapsedSeconds,
    y,
    pitch,
  };
}

function createFlight(width: number, height: number): FlightPlan {
  const entry: EntrySide = Math.random() < 0.5 ? "left" : "right";
  let exit: ExitSide = Math.random() < 0.5 ? "side" : "bottom";
  const sprite = randomBird(width);
  const durationMs = 1100 + Math.random() * 400;
  const routeDurationSeconds = (durationMs - TERMINAL_CLEARANCE_MS) / 1000;
  const { size } = sprite;
  const maxPitchRadians = (MAX_PITCH_DEGREES * Math.PI) / 180;
  const rotatedHalfExtent = (size / 2) * (Math.cos(maxPitchRadians) + Math.sin(maxPitchRadians));
  const rotationClearance = rotatedHalfExtent - size / 2 + 1;
  const x0 = entry === "left" ? -size - rotationClearance : width + rotationClearance;
  const y0 = height * (0.56 + Math.random() * 0.2);
  const trajectoryVariation = Math.random();
  let targetY = exit === "side" ? height * (0.24 + Math.random() * 0.2) : height + rotationClearance;
  const gravity =
    ((1.05 + trajectoryVariation * 0.55) * height) / routeDurationSeconds ** 2;
  // The route clears the rotated body at this point, then remains offscreen for the final 40 ms.
  const sideTargetX = entry === "left" ? width + rotationClearance : -size - rotationClearance;
  const bottomTargetX = exit === "bottom"
    ? entry === "left"
      ? width * (0.38 + Math.random() * 0.24) - size
      : width * (0.62 - Math.random() * 0.24)
    : width / 2;
  const minFittingX = rotatedHalfExtent - size / 2 + 1;
  const maxFittingX = width - rotatedHalfExtent - size / 2 - 1;
  let vy =
    (targetY - y0 - 0.5 * gravity * routeDurationSeconds ** 2) / routeDurationSeconds;
  const overlapY = height - size / 2 - rotatedHalfExtent;
  const discriminant = vy ** 2 - 2 * gravity * (y0 - overlapY);
  const overlapTime = discriminant >= 0 ? (-vy + Math.sqrt(discriminant)) / gravity : Infinity;
  const overlapProgress = overlapTime / routeDurationSeconds;
  const launchSideLimit =
    entry === "left"
      ? (minFittingX - x0 * (1 - overlapProgress)) / overlapProgress
      : (maxFittingX - x0 * (1 - overlapProgress)) / overlapProgress;
  const minBottomX = entry === "left" ? Math.max(minFittingX, launchSideLimit) : minFittingX;
  const maxBottomX = entry === "right" ? Math.min(maxFittingX, launchSideLimit) : maxFittingX;
  if (exit === "bottom" && (overlapProgress <= 0 || overlapProgress > 1 || minBottomX > maxBottomX)) {
    exit = "side";
    targetY = height * 0.34;
    vy = (targetY - y0 - 0.5 * gravity * routeDurationSeconds ** 2) / routeDurationSeconds;
  }
  const targetX = exit === "side"
    ? sideTargetX
    : Math.max(minBottomX, Math.min(maxBottomX, bottomTargetX));
  const vx = (targetX - x0) / routeDurationSeconds;

  return {
    entry,
    exit,
    image: sprite.image,
    size,
    durationMs,
    x0,
    y0,
    vx,
    vy,
    gravity,
  };
}

const HeroSlingshot = () => {
  const layerRef = useRef<HTMLDivElement>(null);
  const [isInView, setIsInView] = useState(false);
  const [isTabVisible, setIsTabVisible] = useState(
    typeof document !== "undefined" && document.visibilityState === "visible",
  );
  const [isReducedMotion, setIsReducedMotion] = useState(false);
  const [flightViews, setFlightViews] = useState<FlightView[]>([]);
  const [trailDots, setTrailDots] = useState<TrailDot[]>([]);
  const [aim, setAim] = useState<Aim | null>(null);
  const activeTouchPointerIdsRef = useRef(new Set<number>());
  const touchSequenceInterruptedRef = useRef(false);

  useEffect(() => {
    const trackTouchStart = (event: PointerEvent) => {
      const hero = layerRef.current?.parentElement;
      if (event.pointerType === "touch" && event.target instanceof Node && hero?.contains(event.target)) {
        activeTouchPointerIdsRef.current.add(event.pointerId);
      }
    };
    const trackTouchEnd = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;
      if (activeTouchPointerIdsRef.current.delete(event.pointerId) && activeTouchPointerIdsRef.current.size === 0) {
        touchSequenceInterruptedRef.current = false;
      }
    };

    document.addEventListener("pointerdown", trackTouchStart);
    document.addEventListener("pointerup", trackTouchEnd);
    document.addEventListener("pointercancel", trackTouchEnd);
    return () => {
      document.removeEventListener("pointerdown", trackTouchStart);
      document.removeEventListener("pointerup", trackTouchEnd);
      document.removeEventListener("pointercancel", trackTouchEnd);
    };
  }, []);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.find((candidate) => candidate.target === layer);
        if (entry) setIsInView(entry.isIntersecting);
      },
      { threshold: 0 },
    );
    observer.observe(layer);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = (event: MediaQueryListEvent) => setIsReducedMotion(event.matches);
    setIsReducedMotion(motionQuery.matches);

    if (motionQuery.addEventListener) {
      motionQuery.addEventListener("change", updatePreference);
      return () => motionQuery.removeEventListener("change", updatePreference);
    }

    motionQuery.addListener(updatePreference);
    return () => motionQuery.removeListener(updatePreference);
  }, []);

  useEffect(() => {
    const updateVisibility = () => {
      const visible = document.visibilityState === "visible";
      if (!visible && activeTouchPointerIdsRef.current.size > 0) {
        touchSequenceInterruptedRef.current = true;
      }
      setIsTabVisible(visible);
    };
    document.addEventListener("visibilitychange", updateVisibility);
    return () => document.removeEventListener("visibilitychange", updateVisibility);
  }, []);

  const canAnimate = isInView && isTabVisible && !isReducedMotion;

  useEffect(() => {
    if (!canAnimate) {
      setFlightViews([]);
      setTrailDots([]);
      setAim(null);
      return;
    }

    const layer = layerRef.current;
    const hero = layer?.parentElement;
    if (!layer || !hero) return;

    let disposed = false;
    let nextDotId = 0;
    let nextFlightId = 0;
    let launchTimeout: number | undefined;
    let animationFrame: number | undefined;
    let activeFlights: ActiveFlight[] = [];
    let dots: TrailDot[] = [];
    let drag: Drag | null = null;
    let touchDrag: TouchDrag | null = null;
    const touchContacts = new Map<number, TouchContact>();
    let touchSequenceBlocked = touchSequenceInterruptedRef.current;
    let pendingAim: Point | null = null;

    const animate = (timestamp: number) => {
      if (disposed) return;

      const activeDrag = drag ?? touchDrag;
      if (activeDrag && pendingAim) {
        setAim(getAim(layer.getBoundingClientRect(), activeDrag, pendingAim));
        pendingAim = null;
      }

      const views: FlightView[] = [];
      const remaining: ActiveFlight[] = [];
      for (const flight of activeFlights) {
        const { plan } = flight;
        const elapsedMs = Math.max(0, timestamp - flight.startedAt);
        const trajectoryElapsedMs = Math.min(elapsedMs, plan.durationMs);

        while (trajectoryElapsedMs >= flight.nextTrailSampleAt) {
          const sampleTime = Math.max(0, flight.nextTrailSampleAt - TRAIL_SAMPLE_INTERVAL_MS);
          const samplePosition = positionAt(plan, sampleTime);
          dots = [
            ...dots,
            {
              id: nextDotId++,
              flightId: flight.id,
              x: samplePosition.x + plan.size / 2,
              y: samplePosition.y + plan.size / 2,
              createdAt: timestamp - (elapsedMs - sampleTime),
              opacity: 1,
            },
          ];
          const flightDots = dots.filter((dot) => dot.flightId === flight.id);
          if (flightDots.length > MAX_TRAIL_DOTS) {
            const retainedIds = new Set(flightDots.slice(-MAX_TRAIL_DOTS).map((dot) => dot.id));
            dots = dots.filter((dot) => dot.flightId !== flight.id || retainedIds.has(dot.id));
          }
          flight.nextTrailSampleAt += TRAIL_SAMPLE_INTERVAL_MS;
        }

        if (elapsedMs < plan.durationMs) {
          views.push({ id: flight.id, ...plan, ...positionAt(plan, elapsedMs) });
          remaining.push(flight);
        }
      }
      activeFlights = remaining;
      setFlightViews(views);

      dots = dots
        .filter((dot) => timestamp - dot.createdAt < TRAIL_LIFETIME_MS)
        .map((dot) => ({
          ...dot,
          opacity: Math.max(0, 1 - (timestamp - dot.createdAt) / TRAIL_LIFETIME_MS),
        }));
      setTrailDots(dots);

      const shouldContinue = activeFlights.length > 0 || dots.length > 0;
      if (shouldContinue) {
        scheduleFrame();
      }
    };

    const scheduleFrame = () => {
      if (disposed || animationFrame !== undefined) return;
      animationFrame = window.requestAnimationFrame((timestamp) => {
        animationFrame = undefined;
        animate(timestamp);
      });
    };

    const addFlight = (plan: FlightPlan, startedAt: number) => {
      activeFlights.push({
        id: nextFlightId++,
        plan,
        startedAt,
        nextTrailSampleAt: TRAIL_SAMPLE_INTERVAL_MS,
      });
      scheduleFrame();
    };

    const syncAimingClass = () => {
      hero.classList.toggle("hero-is-aiming", Boolean(drag || touchDrag));
    };

    const releaseTouchCaptures = (contacts: Iterable<[number, TouchContact]>) => {
      for (const [pointerId, contact] of contacts) {
        const launchZone = contact.launchZone;
        if (!launchZone) continue;
        if (launchZone.hasPointerCapture?.(pointerId)) launchZone.releasePointerCapture(pointerId);
      }
    };

    const clearTouchAim = () => {
      const contactsToRelease = [...touchContacts.entries()];
      const hadTouchAim = touchDrag !== null;
      touchDrag = null;
      if (hadTouchAim && !drag) {
        pendingAim = null;
        setAim(null);
      }
      syncAimingClass();
      releaseTouchCaptures(contactsToRelease);
    };

    const cancelTouchSequence = () => {
      if (touchContacts.size > 0) {
        touchSequenceBlocked = true;
        touchSequenceInterruptedRef.current = true;
      }
      clearTouchAim();
    };

    const touchPoint = (event: PointerEvent): Point => ({ x: event.clientX, y: event.clientY });
    const midpoint = (first: Point, second: Point): Point => ({
      x: (first.x + second.x) / 2,
      y: (first.y + second.y) / 2,
    });

    const startTouch = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;

      const target = event.target instanceof Element ? event.target : null;
      if (!target || !hero.contains(target)) return;
      const launchZone = target.closest(".hero-touch-launch-zone") as HTMLElement | null;
      const contact: TouchContact = { point: touchPoint(event), launchZone };
      touchContacts.set(event.pointerId, contact);

      if (touchSequenceBlocked) return;
      if (drag) {
        touchSequenceBlocked = true;
        return;
      }
      if (!launchZone) {
        if ([...touchContacts.values()].some((candidate) => candidate.launchZone)) {
          touchSequenceBlocked = true;
          if (touchDrag) cancelTouchSequence();
        }
        return;
      }

      if (touchContacts.size === 1) {
        launchZone.setPointerCapture?.(event.pointerId);
        return;
      }

      if (touchContacts.size === 2) {
        const [firstEntry, secondEntry] = [...touchContacts.entries()];
        const [firstId, firstContact] = firstEntry;
        const [secondId, secondContact] = secondEntry;
        if (!firstContact.launchZone || !secondContact.launchZone) {
          touchSequenceBlocked = true;
          return;
        }

        const anchor = midpoint(firstContact.point, secondContact.point);
        touchDrag = {
          pointerIds: [firstId, secondId],
          anchor,
          sprite: randomBird(layer.getBoundingClientRect().width),
        };
        launchZone.setPointerCapture?.(event.pointerId);
        syncAimingClass();
        pendingAim = anchor;
        scheduleFrame();
        return;
      }

      if (touchContacts.size > 2) {
        touchSequenceBlocked = true;
        cancelTouchSequence();
      }
    };

    const moveTouch = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;
      const contact = touchContacts.get(event.pointerId);
      if (!contact) return;
      contact.point = touchPoint(event);

      const activeTouch = touchDrag;
      if (!activeTouch || !activeTouch.pointerIds.includes(event.pointerId)) return;
      const first = touchContacts.get(activeTouch.pointerIds[0]);
      const second = touchContacts.get(activeTouch.pointerIds[1]);
      if (!first || !second) return;
      pendingAim = midpoint(first.point, second.point);
      scheduleFrame();
    };

    const finishTouch = (event: PointerEvent, canceled = false) => {
      if (event.pointerType !== "touch") return;
      const contact = touchContacts.get(event.pointerId);
      if (!contact) {
        if (touchContacts.size === 0 && activeTouchPointerIdsRef.current.size === 0) {
          touchSequenceBlocked = false;
        }
        return;
      }
      contact.point = touchPoint(event);

      const activeTouch = touchDrag;
      const isActivePointer = activeTouch?.pointerIds.includes(event.pointerId) ?? false;
      if (canceled && isActivePointer) {
        touchSequenceBlocked = true;
        touchSequenceInterruptedRef.current = true;
        clearTouchAim();
      } else if (!canceled && isActivePointer && activeTouch) {
        const first = touchContacts.get(activeTouch.pointerIds[0]);
        const second = touchContacts.get(activeTouch.pointerIds[1]);
        const plan = first && second
          ? getAim(layer.getBoundingClientRect(), activeTouch, midpoint(first.point, second.point)).plan
          : null;

        touchSequenceBlocked = true;
        clearTouchAim();
        touchContacts.delete(event.pointerId);
        if (plan) addFlight(plan, performance.now());
        return;
      }

      touchContacts.delete(event.pointerId);
      if (touchContacts.size === 0 && activeTouchPointerIdsRef.current.size === 0) {
        touchSequenceBlocked = false;
        touchSequenceInterruptedRef.current = false;
      } else if (touchContacts.size > 0) {
        touchSequenceBlocked = true;
      }
    };

    const cancelLostTouchCapture = (event: PointerEvent) => {
      if (event.pointerType !== "touch" || !touchContacts.has(event.pointerId)) return;
      touchSequenceBlocked = true;
      touchSequenceInterruptedRef.current = true;
      if (touchDrag?.pointerIds.includes(event.pointerId)) clearTouchAim();
    };

    const cancelTouch = (event: PointerEvent) => finishTouch(event, true);

    const startDrag = (event: PointerEvent) => {
      if (drag || touchDrag || event.pointerType !== "mouse" || !event.isPrimary || event.button !== 0) return;
      if (event.target instanceof Element && event.target.closest(INTERACTIVE_TARGET)) return;

      event.preventDefault();
      const anchor = { x: event.clientX, y: event.clientY };
      drag = {
        pointerId: event.pointerId,
        anchor,
        sprite: randomBird(layer.getBoundingClientRect().width),
      };
      hero.setPointerCapture?.(event.pointerId);
      syncAimingClass();
      pendingAim = anchor;
      scheduleFrame();
    };

    const moveDrag = (event: PointerEvent) => {
      if (drag?.pointerId !== event.pointerId) return;
      pendingAim = { x: event.clientX, y: event.clientY };
      scheduleFrame();
    };

    const clearDrag = () => {
      if (!drag) return;
      const { pointerId } = drag;
      drag = null;
      pendingAim = null;
      syncAimingClass();
      if (hero.hasPointerCapture?.(pointerId)) hero.releasePointerCapture(pointerId);
    };

    const cancelDrag = () => {
      clearDrag();
      setAim(null);
    };
    const cancelPointer = (event: PointerEvent) => {
      if (drag?.pointerId === event.pointerId) cancelDrag();
    };
    const cancelOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (drag) cancelDrag();
      if (touchContacts.size > 0 || touchDrag) cancelTouchSequence();
    };
    const releaseDrag = (event: PointerEvent) => {
      if (!drag || drag.pointerId !== event.pointerId || event.button !== 0) return;
      const position = { x: event.clientX, y: event.clientY };
      const { plan } = getAim(layer.getBoundingClientRect(), drag, position);
      cancelDrag();
      if (plan) addFlight(plan, performance.now());
    };

    const launch = () => {
      launchTimeout = undefined;
      if (disposed) return;

      const bounds = layer.getBoundingClientRect();
      const launchedAt = performance.now();
      activeFlights = activeFlights.filter(
        (flight) => launchedAt - flight.startedAt < flight.plan.durationMs + TRAIL_LIFETIME_MS,
      );
      dots = dots.filter((dot) => launchedAt - dot.createdAt < TRAIL_LIFETIME_MS);
      const width = layer.clientWidth || bounds.width;
      const height = layer.clientHeight || bounds.height;
      if (width > 0 && height > 0) {
        addFlight(createFlight(width, height), launchedAt);
      }

      const liveFlightViews = activeFlights.flatMap((flight) => {
        const elapsedMs = Math.max(0, launchedAt - flight.startedAt);
        return elapsedMs < flight.plan.durationMs
          ? [{ id: flight.id, ...flight.plan, ...positionAt(flight.plan, elapsedMs) }]
          : [];
      });
      setFlightViews(liveFlightViews);
      setTrailDots(dots);

      launchTimeout = window.setTimeout(launch, getLaunchDelayMs());
    };

    const cancelAllAiming = () => {
      cancelDrag();
      if (touchContacts.size > 0 || touchDrag) cancelTouchSequence();
    };

    launchTimeout = window.setTimeout(launch, FIRST_LAUNCH_DELAY_MS);
    hero.addEventListener("pointerdown", startDrag);
    hero.addEventListener("pointermove", moveDrag);
    hero.addEventListener("pointerup", releaseDrag);
    hero.addEventListener("pointercancel", cancelPointer);
    hero.addEventListener("lostpointercapture", cancelPointer);
    window.addEventListener("keydown", cancelOnEscape);
    document.addEventListener("pointerdown", startTouch);
    document.addEventListener("pointermove", moveTouch);
    document.addEventListener("pointerup", finishTouch);
    document.addEventListener("pointercancel", cancelTouch);
    document.addEventListener("lostpointercapture", cancelLostTouchCapture);
    window.addEventListener("blur", cancelAllAiming);

    return () => {
      disposed = true;
      if (touchContacts.size > 0) touchSequenceInterruptedRef.current = true;
      hero.removeEventListener("pointerdown", startDrag);
      hero.removeEventListener("pointermove", moveDrag);
      hero.removeEventListener("pointerup", releaseDrag);
      hero.removeEventListener("pointercancel", cancelPointer);
      hero.removeEventListener("lostpointercapture", cancelPointer);
      window.removeEventListener("keydown", cancelOnEscape);
      document.removeEventListener("pointerdown", startTouch);
      document.removeEventListener("pointermove", moveTouch);
      document.removeEventListener("pointerup", finishTouch);
      document.removeEventListener("pointercancel", cancelTouch);
      document.removeEventListener("lostpointercapture", cancelLostTouchCapture);
      window.removeEventListener("blur", cancelAllAiming);
      clearDrag();
      clearTouchAim();
      if (launchTimeout !== undefined) window.clearTimeout(launchTimeout);
      if (animationFrame !== undefined) window.cancelAnimationFrame(animationFrame);
      activeFlights = [];
      dots = [];
    };
  }, [canAnimate]);

  const previewPlan = aim?.plan;
  const previewCount = previewPlan
    ? Math.min(MAX_TRAIL_DOTS, Math.floor(previewPlan.durationMs / TRAIL_SAMPLE_INTERVAL_MS))
    : 0;

  return (
    <div ref={layerRef} className="hero-slingshot" aria-hidden="true">
      {trailDots.map((dot) => (
        <span
          key={dot.id}
          className="hero-trail-dot"
          data-flight-id={dot.flightId}
          style={{
            left: `${dot.x}px`,
            top: `${dot.y}px`,
            opacity: dot.opacity,
          }}
        />
      ))}
      {previewPlan && Array.from({ length: previewCount }, (_, index) => {
        const point = positionAt(previewPlan, (index + 1) * TRAIL_SAMPLE_INTERVAL_MS);
        const halfSize = previewPlan.size / 2;
        return (
          <span
            key={index}
            className="hero-trail-dot hero-preview-dot"
            style={{
              translate: `${point.x + halfSize}px ${point.y + halfSize}px`,
              scale: 1.25 - index * (0.97 / Math.max(1, previewCount - 1)),
            }}
          />
        );
      })}
      {flightViews.map((flightView) => (
        <span
          key={flightView.id}
          className="hero-flight"
          data-flight-id={flightView.id}
          data-entry={flightView.entry}
          data-exit={flightView.exit}
          style={{
            left: flightView.manual ? 0 : `${flightView.x}px`,
            top: flightView.manual ? 0 : `${flightView.y}px`,
            translate: flightView.manual ? `${flightView.x}px ${flightView.y}px` : undefined,
            width: `${flightView.size}px`,
            height: `${flightView.size}px`,
            transform: `scaleX(${flightView.entry === "left" ? 1 : -1}) rotate(${flightView.pitch}deg)`,
          }}
        >
          <img
            src={flightView.image}
            width={flightView.size}
            height={flightView.size}
            alt=""
            draggable={false}
          />
        </span>
      ))}
      {aim && (
        <img
          className="hero-aim-bird"
          src={aim.sprite.image}
          width={aim.sprite.size}
          height={aim.sprite.size}
          style={{ translate: `${aim.position.x}px ${aim.position.y}px` }}
          alt=""
          draggable={false}
        />
      )}
    </div>
  );
};

export default HeroSlingshot;
