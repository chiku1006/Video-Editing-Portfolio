"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import {
  entranceStagger,
  playEntrance,
  useServerRenderedMount,
} from "./entrance-motion";
import { getPendingIntroExit } from "./site-intro";

export function PageMotion({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const serverRendered = useServerRenderedMount();

  useLayoutEffect(() => {
    const scope = container.current;
    if (!scope) return;

    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", (context) => {
      const introExit = getPendingIntroExit();
      const alreadyVisible = serverRendered.current && !introExit;
      const entering = scope.querySelectorAll(
        "[data-page-enter], [data-title-enter]",
      );
      const cancelEntrance =
        entering.length && !alreadyVisible
          ? playEntrance(entering, introExit, entranceStagger)
          : undefined;

      let sections = Array.from(scope.querySelectorAll("[data-scroll-reveal]"));
      if (alreadyVisible) {
        sections = sections.filter((section) => {
          const { top, bottom } = section.getBoundingClientRect();
          return bottom <= 0 || top >= window.innerHeight;
        });
      }
      if (!sections.length || !("IntersectionObserver" in window)) {
        return cancelEntrance;
      }
      gsap.set(sections, { opacity: 0, y: 20 });
      const observer = new IntersectionObserver(
        (entries) => {
          const visible = entries
            .filter((entry) => entry.isIntersecting)
            .map((entry) => entry.target);
          if (!visible.length) return;
          visible.forEach((element) => observer.unobserve(element));
          context.add(() => {
            gsap.to(visible, {
              opacity: 1,
              y: 0,
              duration: 0.55,
              stagger: 0.065,
              ease: "power3.out",
              clearProps: "opacity,transform",
            });
          });
        },
        { threshold: 0.1 },
      );

      let active = true;
      const observeSections = () => {
        if (active) sections.forEach((section) => observer.observe(section));
      };
      if (introExit) {
        void introExit.then(observeSections, observeSections);
      } else {
        observeSections();
      }

      function revealFocused(event: FocusEvent) {
        if (!(event.target instanceof Element)) return;
        const section = event.target.closest("[data-scroll-reveal]");
        if (!section || !scope?.contains(section)) return;
        observer.unobserve(section);
        gsap.killTweensOf(section);
        gsap.set(section, { clearProps: "opacity,transform" });
      }
      scope.addEventListener("focusin", revealFocused);
      return () => {
        active = false;
        cancelEntrance?.();
        observer.disconnect();
        scope.removeEventListener("focusin", revealFocused);
      };
    });

    return () => media.revert();
  }, [serverRendered]);

  return (
    <div ref={container} className={className}>
      {children}
    </div>
  );
}
