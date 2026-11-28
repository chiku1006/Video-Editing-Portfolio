"use client";

import { useEffect, useRef, useState } from "react";
import "./site-intro.css";

export function getPendingIntroExit() {
  const progress = document.querySelector("[data-intro-progress]");
  const [animation] = progress?.getAnimations() ?? [];
  return animation?.playState === "running" ? animation.finished : undefined;
}

export function SiteIntro() {
  const panel = useRef<HTMLDivElement>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const [slide] = panel.current?.getAnimations() ?? [];
    const listeners = new AbortController();
    const dismiss = () => {
      if (listeners.signal.aborted) return;
      setDismissed(true);
      listeners.abort();
    };

    document.addEventListener("focusin", dismiss, {
      once: true,
      signal: listeners.signal,
    });
    // CSS owns the first-paint sequence so page access does not depend on hydration.
    void Promise.resolve(slide?.finished).then(dismiss, dismiss);
    return () => listeners.abort();
  }, []);

  if (dismissed) return null;

  return (
    <div className="site-intro" ref={panel} aria-hidden="true">
      <p className="site-intro-brand">Soumen Mandal</p>
      <p className="site-intro-words">
        <span>Imagine.</span>
        <span>Create.</span>
        <span>Motion.</span>
      </p>
      <span className="site-intro-count" />
      <div className="site-intro-track">
        <div data-intro-progress />
      </div>
    </div>
  );
}
