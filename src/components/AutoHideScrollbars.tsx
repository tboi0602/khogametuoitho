"use client";
import { useEffect } from "react";

const HIDE_DELAY_MS = 850;

/**
 * Reveals thin scrollbars only while an element (or the document itself) is
 * actively scrolling, then hides them again once scrolling stops.
 */
export function AutoHideScrollbars() {
  useEffect(() => {
    const timers = new WeakMap<Element, number>();
    const onScroll = (event: Event) => {
      const target =
        event.target === document || event.target === window
          ? document.documentElement
          : event.target instanceof Element
            ? event.target
            : null;
      if (!target) return;
      target.setAttribute("data-scrolling", "true");
      const prev = timers.get(target);
      if (prev !== undefined) window.clearTimeout(prev);
      timers.set(
        target,
        window.setTimeout(() => {
          target.removeAttribute("data-scrolling");
          timers.delete(target);
        }, HIDE_DELAY_MS),
      );
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, []);
  return null;
}
