import { useEffect } from 'react';

const SCROLLABLE_OVERFLOW_RE = /(auto|scroll|overlay)/;

/**
 * Checks whether an intermediate element between event target and our container
 * can consume the vertical scroll itself (e.g., dropdowns, modals, inner tables).
 */
const hasNestedVerticalScroll = (startEl, boundaryEl, deltaY) => {
  let node = startEl;
  while (node && node !== boundaryEl && node !== document.body) {
    if (node instanceof HTMLElement) {
      const style = window.getComputedStyle(node);
      if (SCROLLABLE_OVERFLOW_RE.test(style.overflowY)) {
        const maxScroll = node.scrollHeight - node.clientHeight;
        if (maxScroll > 1) {
          if (deltaY > 0 && node.scrollTop < maxScroll - 1) return true;
          if (deltaY < 0 && node.scrollTop > 1) return true;
        }
      }
    }
    node = node.parentElement;
  }
  return false;
};

/**
 * Smooths discrete desktop mouse-wheel scrolling on a scroll container using
 * frame-rate-independent exponential ease-out interpolation, while leaving
 * precision trackpads, touch, keyboard, and nested scrollables native.
 */
export const useSmoothWheelScroll = (ref) => {
  useEffect(() => {
    const el = ref?.current;
    if (!el) return;

    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (motionQuery?.matches) return;

    let targetTop = el.scrollTop;
    let currentTop = el.scrollTop;
    let rafId = null;
    let lastTime = 0;
    let isAnimating = false;

    const stopAnimation = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      isAnimating = false;
      lastTime = 0;
    };

    const step = (now) => {
      if (!lastTime) lastTime = now;
      const dt = Math.min((now - lastTime) / 16.667, 3);
      lastTime = now;

      const diff = targetTop - currentTop;
      if (Math.abs(diff) < 0.6) {
        el.scrollTop = targetTop;
        currentTop = targetTop;
        stopAnimation();
        return;
      }

      const ease = 1 - Math.pow(1 - 0.2, dt);
      currentTop += diff * ease;
      el.scrollTop = currentTop;
      rafId = requestAnimationFrame(step);
    };

    const handleWheel = (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;

      // Normalize deltaY for line/page wheel modes
      let delta = e.deltaY;
      if (e.deltaMode === 1) delta *= 32;
      else if (e.deltaMode === 2) delta *= el.clientHeight * 0.85;

      if (!delta) return;

      // Keep high-precision trackpad / touch gestures 100% native
      if (e.deltaMode === 0 && Math.abs(e.deltaY) < 35) {
        stopAnimation();
        return;
      }

      // Let nested scroll containers (dropdowns, modals, textareas) handle their own scroll
      if (hasNestedVerticalScroll(e.target, el, delta)) {
        return;
      }

      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      if (maxScroll <= 0) return;

      e.preventDefault();

      if (!isAnimating) {
        currentTop = el.scrollTop;
        targetTop = currentTop;
        isAnimating = true;
      }

      targetTop = Math.max(0, Math.min(maxScroll, targetTop + delta));
      if (rafId === null) {
        lastTime = 0;
        rafId = requestAnimationFrame(step);
      }
    };

    // Sync target if user drags scrollbar, uses keyboard, or triggers programmatic scroll
    const handleNativeScroll = () => {
      if (!isAnimating) {
        targetTop = el.scrollTop;
        currentTop = el.scrollTop;
      }
    };

    const handleInterrupt = () => {
      stopAnimation();
      targetTop = el.scrollTop;
      currentTop = el.scrollTop;
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    el.addEventListener('scroll', handleNativeScroll, { passive: true });
    el.addEventListener('pointerdown', handleInterrupt, { passive: true });

    return () => {
      stopAnimation();
      el.removeEventListener('wheel', handleWheel);
      el.removeEventListener('scroll', handleNativeScroll);
      el.removeEventListener('pointerdown', handleInterrupt);
    };
  }, [ref]);
};
