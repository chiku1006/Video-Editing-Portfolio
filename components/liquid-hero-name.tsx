"use client";

import { useEffect, useRef } from "react";

const hoverQuery =
  "(any-hover: hover) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)";
const paintInterval = 1000 / 60;

type Spring = { value: number; velocity: number };
type Point = { x: number; y: number };

const contour = Array.from({ length: 16 }, (_, index) => {
  const angle = (index * Math.PI) / 8;
  return { angle, horizontal: Math.cos(angle), vertical: Math.sin(angle) };
});

function liquidMask(x: Spring, y: Spring, radius: number, time: number) {
  const speed = Math.hypot(x.velocity, y.velocity);
  const stretch = Math.min(0.26, speed / 2200);
  const directionX = speed ? x.velocity / speed : 0;
  const directionY = speed ? y.velocity / speed : 0;
  const phase = x.value * 0.018 + y.value * 0.011;
  const centerX =
    x.value + radius * (0.07 * Math.sin(time * 1.1) + 0.025 * Math.sin(time * 0.53));
  const centerY = y.value + radius * 0.055 * Math.sin(time * 0.87 + 0.8);
  const breathingRadius =
    radius * (1 + 0.045 * Math.sin(time * 1.24) + 0.018 * Math.sin(time * 0.57));
  const broadWave = phase - time * 0.68;
  const crossWave = time * 1.07 - phase;
  const ripple = phase * 0.5 - time * 1.52;

  // Counter-traveling waves keep the contour morphing even after tracking settles.
  const points = contour.map(({ angle, horizontal, vertical }) => {
    const extension = stretch * (horizontal * directionX + vertical * directionY);
    const distance =
      breathingRadius *
      (1 +
        0.13 * Math.cos(2 * angle + broadWave) +
        0.16 * Math.sin(3 * angle + crossWave) +
        0.055 * Math.cos(5 * angle + ripple));
    return {
      x: centerX + distance * (horizontal + directionX * extension),
      y: centerY + distance * (vertical * 0.88 + directionY * extension),
    };
  });

  const coordinates = (point: Point) =>
    `${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
  let path = `M${coordinates(points[0])}`;
  // Convert the closed contour to continuous cubic curves to keep the lobes soft.
  for (let index = 0; index < points.length; index++) {
    const previous = points[(index + points.length - 1) % points.length];
    const start = points[index];
    const end = points[(index + 1) % points.length];
    const next = points[(index + 2) % points.length];
    const out = {
      x: start.x + (end.x - previous.x) / 6,
      y: start.y + (end.y - previous.y) / 6,
    };
    const into = {
      x: end.x - (next.x - start.x) / 6,
      y: end.y - (next.y - start.y) / 6,
    };
    path += ` C${coordinates(out)} ${coordinates(into)} ${coordinates(end)}`;
  }
  return `path("${path} Z")`;
}

function advanceSpring(
  spring: Spring,
  target: number,
  elapsed: number,
  rate: number,
  damping = 1,
) {
  // Solve the spring in elapsed seconds so settling is refresh-rate independent.
  const difference = spring.value - target;
  const drag = rate * damping;
  const decay = Math.exp(-drag * elapsed);
  const momentum = spring.velocity + drag * difference;

  if (damping === 1) {
    spring.value = target + (difference + momentum * elapsed) * decay;
    spring.velocity = (spring.velocity - drag * momentum * elapsed) * decay;
    return;
  }

  const frequency = rate * Math.sqrt(1 - damping * damping);
  const sine = Math.sin(frequency * elapsed);
  const cosine = Math.cos(frequency * elapsed);
  const offset = (difference * cosine + (momentum / frequency) * sine) * decay;
  spring.value = target + offset;
  spring.velocity =
    (momentum * cosine - difference * frequency * sine) * decay - drag * offset;
}

export function LiquidHeroName() {
  const word = useRef<HTMLSpanElement>(null);
  const liquid = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!word.current || !liquid.current) return;
    const text = word.current;
    const overlay = liquid.current;
    const hero = text.closest<HTMLElement>(".studio-hero");
    const original = text.firstChild;
    if (!hero || !original || !CSS.supports("clip-path", 'path("M0 0 H1 V1 Z")')) {
      return;
    }

    const preference = window.matchMedia(hoverQuery);
    const letters = document.createRange();
    letters.selectNodeContents(original);
    const x = { value: 0, velocity: 0 };
    const y = { value: 0, velocity: 0 };
    const strength = { value: 0, velocity: 0 };
    let targetX = 0;
    let targetY = 0;
    let targetStrength = 0;
    let radius = 0;
    let pointer: Point | null = null;
    let needsMeasure = false;
    let frame = 0;
    let previousTime = 0;
    let flowStart = 0;
    let nextPaint = 0;
    let listeners: AbortController | undefined;

    function measure() {
      needsMeasure = false;
      targetStrength = 0;
      if (!pointer) return;

      const bounds = letters.getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= window.innerHeight) return;
      radius = Math.min(83, Math.max(38, bounds.height * 0.62));
      const dx = Math.max(bounds.left - pointer.x, 0, pointer.x - bounds.right);
      const dy = Math.max(bounds.top - pointer.y, 0, pointer.y - bounds.bottom);
      const proximity = 1 - Math.min(1, Math.hypot(dx, dy) / (radius * 0.85));
      if (!proximity) return;

      const line = text.getBoundingClientRect();
      targetX = pointer.x - line.left;
      targetY = pointer.y - line.top;
      targetStrength = proximity * proximity * (3 - 2 * proximity);
      if (strength.value === 0) {
        x.value = targetX;
        y.value = targetY;
        x.velocity = y.velocity = 0;
      }
    }

    function hideLiquid() {
      overlay.style.opacity = "0";
      overlay.style.removeProperty("clip-path");
    }

    function draw(time: number) {
      frame = 0;
      // Keep paint work near 60 Hz on high-refresh displays.
      if (time + 0.5 < nextPaint) {
        frame = requestAnimationFrame(draw);
        return;
      }
      if (!nextPaint || time >= nextPaint + paintInterval) nextPaint = time;
      nextPaint += paintInterval;

      const elapsed = previousTime
        ? Math.min((time - previousTime) / 1000, 0.05)
        : 1 / 60;
      previousTime = time;
      if (needsMeasure) measure();

      advanceSpring(strength, targetStrength, elapsed, 20);
      if (strength.value < 0.003 && targetStrength < 0.003) {
        if (overlay.style.opacity !== "0") hideLiquid();
        strength.value = strength.velocity = 0;
        previousTime = flowStart = nextPaint = 0;
        return;
      }

      // A slightly underdamped position spring lets the ink overshoot gently.
      advanceSpring(x, targetX, elapsed, 32, 0.76);
      advanceSpring(y, targetY, elapsed, 32, 0.76);
      const amount = Math.min(1, strength.value);
      if (!flowStart) flowStart = time;
      // Animate the fill mask. The underlying word never receives a filter.
      overlay.style.clipPath = liquidMask(
        x,
        y,
        radius * (0.62 + amount * 0.38),
        (time - flowStart) / 1000,
      );
      const opacity = amount.toFixed(3);
      if (overlay.style.opacity !== opacity) overlay.style.opacity = opacity;

      frame = requestAnimationFrame(draw);
    }

    function scheduleMeasure() {
      needsMeasure = true;
      if (!frame) frame = requestAnimationFrame(draw);
    }

    function release() {
      if (!pointer) return;
      pointer = null;
      scheduleMeasure();
    }

    function move(event: PointerEvent) {
      if (
        event.pointerType !== "mouse" ||
        event.buttons ||
        (event.target instanceof Element && event.target.closest("dialog[open]"))
      ) {
        release();
        return;
      }
      pointer = { x: event.clientX, y: event.clientY };
      scheduleMeasure();
    }

    function refresh() {
      if (pointer) scheduleMeasure();
    }

    function reset() {
      cancelAnimationFrame(frame);
      frame = previousTime = flowStart = nextPaint = targetStrength = 0;
      strength.value = strength.velocity = 0;
      needsMeasure = false;
      pointer = null;
      hideLiquid();
    }

    const syncPreference = () => {
      listeners?.abort();
      reset();
      if (!preference.matches) return;

      listeners = new AbortController();
      const options = { passive: true, signal: listeners.signal };
      hero.addEventListener("pointermove", move, options);
      hero.addEventListener("pointerleave", release, options);
      hero.addEventListener("pointerdown", release, options);
      hero.addEventListener("pointercancel", release, options);
      window.addEventListener("scroll", refresh, { ...options, capture: true });
      window.addEventListener("resize", refresh, options);
      window.addEventListener("blur", reset, options);
      document.addEventListener("visibilitychange", reset, options);
    };

    syncPreference();
    preference.addEventListener("change", syncPreference);
    return () => {
      listeners?.abort();
      preference.removeEventListener("change", syncPreference);
      reset();
    };
  }, []);

  return (
    <span ref={word} data-title-enter style={{ position: "relative" }}>
      Soumen
      <span
        ref={liquid}
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          color: "var(--accent)",
          opacity: 0,
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        Soumen
      </span>
    </span>
  );
}
