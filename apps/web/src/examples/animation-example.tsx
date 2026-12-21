"use client";

import { useRef } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { motion, useReducedMotion } from "motion/react";

gsap.registerPlugin(useGSAP);

export function AnimationExample() {
  const scope = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useGSAP(() => {
    if (!reduced) gsap.fromTo("[data-sequence]", { x: -8 }, { x: 0, duration: 0.3, stagger: 0.1 });
  }, { scope, dependencies: [reduced], revertOnUpdate: true });
  return <div ref={scope}><p data-sequence>Contoh sequence terisolasi</p><motion.button type="button" whileTap={reduced ? undefined : { scale: 0.97 }}>Tekan</motion.button></div>;
}
