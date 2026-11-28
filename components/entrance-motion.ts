import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { useRef, useSyncExternalStore } from "react";

gsap.registerPlugin(CustomEase);

const entranceEase = CustomEase.create("page-entrance", "0.22, 1, 0.36, 1");
export const entranceStagger = 0.08;

const subscribe = () => () => {};
const clientSnapshot = () => false;
const serverSnapshot = () => true;

export function useServerRenderedMount() {
  // Remember which mounts already had HTML on screen before React ran.
  const hydrating = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  return useRef(hydrating);
}

export function playEntrance(
  targets: HTMLElement | NodeListOf<Element>,
  introExit: Promise<Animation> | undefined,
  offset = 0,
) {
  const entrance = gsap.timeline({ paused: true }).fromTo(
    targets,
    { opacity: 0, filter: "blur(12px)", y: -24 },
    {
      opacity: 1,
      filter: "blur(0px)",
      y: 0,
      duration: 0.9,
      stagger: entranceStagger,
      ease: entranceEase,
      clearProps: "opacity,filter,transform",
    },
    // Give the sliding overlay a head start so the reveal is visible underneath it.
    introExit ? 0.24 + offset : 0,
  );

  if (!introExit) {
    entrance.play();
    return;
  }

  let active = true;
  void introExit.then(
    () => {
      if (active) entrance.play();
    },
    () => {
      if (active) entrance.progress(1).pause();
    },
  );
  return () => {
    active = false;
  };
}
