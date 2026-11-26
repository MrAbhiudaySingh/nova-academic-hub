import React, { useEffect, useRef } from "react";

/**
 * Ultra-High-Performance GPU-Accelerated Custom Cursor
 * - Zero layout thrashing (uses pure translate3d and scale transforms on the compositor thread)
 * - Zero getBoundingClientRect in animation loops
 * - 120Hz/144Hz buttery smooth fluid spring physics
 * - Seamless hover scaling on interactive buttons and links
 * - Auto-hides on text inputs for native I-beam precision
 */
export const CustomCursor: React.FC = () => {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Only enable on fine pointer devices (desktops/laptops with mouse/trackpad)
    const isFinePointer = window.matchMedia("(pointer: fine)").matches;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!isFinePointer || prefersReducedMotion) return;

    document.body.classList.add("has-custom-cursor");

    let mx = -100;
    let my = -100;
    let rx = -100;
    let ry = -100;
    let isHovering = false;
    let isClicking = false;
    let isHidden = true;
    let isTextInput = false;
    let rafId = 0;

    const onMouseMove = (e: MouseEvent) => {
      mx = e.clientX;
      my = e.clientY;
      if (isHidden) {
        isHidden = false;
        rx = mx;
        ry = my;
      }

      // Fast, zero-reflow check using element tags
      const target = e.target as HTMLElement | null;
      if (target) {
        isTextInput = Boolean(
          target.closest("input, textarea, select, [contenteditable='true']")
        );
        isHovering = Boolean(
          target.closest("button, a, [role='button'], .cursor-pointer, input[type='button'], input[type='submit']")
        );
      }
    };

    const onMouseDown = () => { isClicking = true; };
    const onMouseUp = () => { isClicking = false; };
    const onMouseLeave = () => { isHidden = true; };
    const onMouseEnter = () => { isHidden = false; };

    const animate = () => {
      // Fluid spring follower with GPU translate3d
      rx += (mx - rx) * 0.32;
      ry += (my - ry) * 0.32;

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${mx}px, ${my}px, 0) translate(-50%, -50%)`;
        dotRef.current.style.opacity = isHidden || isTextInput ? "0" : "1";
      }

      if (ringRef.current) {
        const scale = isTextInput ? 0 : (isClicking ? 0.75 : (isHovering ? 1.55 : 1));
        ringRef.current.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, -50%) scale(${scale})`;
        ringRef.current.style.opacity = isHidden || isTextInput ? "0" : (isHovering ? "0.9" : "0.75");
        ringRef.current.style.borderColor = isHovering 
          ? "var(--accent)" 
          : "color-mix(in srgb, var(--accent) 70%, white)";
      }

      rafId = requestAnimationFrame(animate);
    };

    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("mousedown", onMouseDown, { passive: true });
    window.addEventListener("mouseup", onMouseUp, { passive: true });
    document.addEventListener("mouseleave", onMouseLeave, { passive: true });
    document.addEventListener("mouseenter", onMouseEnter, { passive: true });

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      document.removeEventListener("mouseleave", onMouseLeave);
      document.removeEventListener("mouseenter", onMouseEnter);
      document.body.classList.remove("has-custom-cursor");
    };
  }, []);

  return (
    <>
      {/* Precision Core Dot */}
      <div
        ref={dotRef}
        className="fixed top-0 left-0 w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_#14b8a6] pointer-events-none z-[9999] will-change-transform transition-opacity duration-150"
        style={{ transform: "translate3d(-100px, -100px, 0)" }}
        aria-hidden="true"
      />
      {/* Ethereal Smooth Follower Halo */}
      <div
        ref={ringRef}
        className="fixed top-0 left-0 w-8 h-8 rounded-full border-[1.5px] border-teal-400 bg-teal-500/15 shadow-[0_0_16px_rgba(20,184,166,0.35)] pointer-events-none z-[9998] will-change-transform transition-[border-color,opacity] duration-150"
        style={{ transform: "translate3d(-100px, -100px, 0)" }}
        aria-hidden="true"
      />
    </>
  );
};

export default CustomCursor;
