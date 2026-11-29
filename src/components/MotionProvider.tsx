"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Lenis from "lenis";
import { MotionConfig, motion, useScroll, useSpring } from "framer-motion";

export type MotionMode = "dynamic" | "subtle" | "off";

interface MotionContextValue {
  motionMode: MotionMode;
  scrollToSection: (sectionId: string) => void;
  setScrollLocked: (locked: boolean) => void;
  isReduced: boolean;
}

const MotionSettingsContext = createContext<MotionContextValue | null>(null);

export function useMotionSettings() {
  const ctx = useContext(MotionSettingsContext);
  if (!ctx) {
    throw new Error("useMotionSettings must be used inside MotionProvider");
  }
  return ctx;
}

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const [scrollLocked, setScrollLocked] = useState(false);
  const lenisRef = useRef<Lenis | null>(null);
  const motionMode: MotionMode = "dynamic";

  useEffect(() => {
    document.documentElement.setAttribute("data-motion", motionMode);
  }, [motionMode]);

  // Smooth scrolling active across storefront pages
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.4,
    });

    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Pause Lenis & prevent scroll bleed when modals/drawers open
  useEffect(() => {
    if (scrollLocked) {
      lenisRef.current?.stop();
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
      lenisRef.current?.start();
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [scrollLocked]);

  const scrollToSection = useCallback((sectionId: string) => {
    const targetId = sectionId.replace(/^#/, "");
    const el =
      targetId === "top" ? document.body : document.getElementById(targetId);
    if (!el) return;

    if (lenisRef.current) {
      lenisRef.current.scrollTo(targetId === "top" ? 0 : el, {
        offset: targetId === "top" ? 0 : -72,
        duration: 1.1,
      });
    } else {
      const y =
        targetId === "top"
          ? 0
          : el.getBoundingClientRect().top + window.scrollY - 72;
      window.scrollTo({
        top: y,
        behavior: "smooth",
      });
    }
  }, []);

  const value = useMemo<MotionContextValue>(
    () => ({
      motionMode,
      scrollToSection,
      setScrollLocked,
      isReduced: false,
    }),
    [scrollToSection]
  );

  return (
    <MotionSettingsContext.Provider value={value}>
      <MotionConfig reducedMotion="never">
        <ScrollProgressLine />
        {children}
      </MotionConfig>
    </MotionSettingsContext.Provider>
  );
}

function ScrollProgressLine() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none fixed top-0 right-0 left-0 z-50 h-[2px] origin-left bg-[#0b0c0e]"
      style={{ scaleX }}
    />
  );
}
