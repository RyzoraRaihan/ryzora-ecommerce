"use client";

import { useEffect } from "react";

export function MobileScrollHeader() {
  useEffect(() => {
    const media = window.matchMedia("(max-width: 850px)");
    const body = document.body;
    let lastY = window.scrollY;
    let ticking = false;

    const reset = () => {
      body.classList.remove("mobile-header-hidden");
      lastY = window.scrollY;
    };
    const update = () => {
      const currentY = Math.max(0, window.scrollY);
      if (!media.matches || body.querySelector(".admin-shell")) {
        reset();
      } else if (currentY < 90 || currentY < lastY - 5) {
        body.classList.remove("mobile-header-hidden");
      } else if (currentY > lastY + 5 && currentY > 110) {
        body.classList.add("mobile-header-hidden");
      }
      lastY = currentY;
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(update);
        ticking = true;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    media.addEventListener("change", reset);
    reset();
    return () => {
      window.removeEventListener("scroll", onScroll);
      media.removeEventListener("change", reset);
      body.classList.remove("mobile-header-hidden");
    };
  }, []);
  return null;
}
