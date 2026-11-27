import { useEffect, useRef } from 'react';

const INTERACTIVE_SELECTOR = 'a, button, mark, [role="button"], [role="radio"], label';
const TEXT_INPUT_SELECTOR = 'textarea, input[type="text"]';

/**
 * Lightweight, compositor-only cursor movement effect:
 * - Soft ambient radial glow that smoothly glides behind the pointer
 * - Precision follower ring that responds subtly to interactive controls and clicks
 * - Automatically disabled on coarse/touch pointers and when prefers-reduced-motion is enabled
 * - Strictly pointer-events-none; never interferes with text selection, focus, or privacy
 */
export function CursorEffect() {
  const glowRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const finePointer = window.matchMedia('(pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    if (!finePointer.matches || reducedMotion.matches) {
      return;
    }

    const glowEl = glowRef.current;
    const ringEl = ringRef.current;
    if (!glowEl || !ringEl) {
      return;
    }

    let targetX = -200;
    let targetY = -200;
    let ringX = -200;
    let ringY = -200;
    let glowX = -200;
    let glowY = -200;

    let visible = false;
    let isInteractive = false;
    let isInTextInput = false;
    let isPressed = false;
    let rafId = 0;

    const renderFrame = () => {
      ringX += (targetX - ringX) * 0.22;
      ringY += (targetY - ringY) * 0.22;
      glowX += (targetX - glowX) * 0.1;
      glowY += (targetY - glowY) * 0.1;

      const ringScale = isPressed ? 0.82 : isInteractive ? 1.55 : 1;
      const ringOpacity = !visible ? 0 : isInTextInput ? 0.15 : isInteractive ? 0.85 : 0.45;
      const glowOpacity = !visible ? 0 : isInTextInput ? 0.35 : 0.75;

      glowEl.style.transform = `translate3d(${glowX - 180}px, ${glowY - 180}px, 0)`;
      glowEl.style.opacity = String(glowOpacity);

      ringEl.style.transform = `translate3d(${ringX - 16}px, ${ringY - 16}px, 0) scale(${ringScale})`;
      ringEl.style.opacity = String(ringOpacity);

      if (visible || Math.abs(targetX - glowX) > 0.5 || Math.abs(targetY - glowY) > 0.5) {
        rafId = window.requestAnimationFrame(renderFrame);
      } else {
        rafId = 0;
      }
    };

    const ensureLoop = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;

      if (!visible) {
        ringX = targetX;
        ringY = targetY;
        glowX = targetX;
        glowY = targetY;
        visible = true;
      }

      const target = e.target as Element | null;
      isInTextInput = Boolean(target?.closest(TEXT_INPUT_SELECTOR));
      isInteractive = !isInTextInput && Boolean(target?.closest(INTERACTIVE_SELECTOR));

      ensureLoop();
    };

    const handleMouseDown = () => {
      isPressed = true;
      ensureLoop();
    };

    const handleMouseUp = () => {
      isPressed = false;
      ensureLoop();
    };

    const handleLeave = () => {
      visible = false;
      isPressed = false;
      isInteractive = false;
      isInTextInput = false;
      ensureLoop();
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mousedown', handleMouseDown, { passive: true });
    window.addEventListener('mouseup', handleMouseUp, { passive: true });
    document.addEventListener('mouseleave', handleLeave);
    window.addEventListener('blur', handleLeave);

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      document.removeEventListener('mouseleave', handleLeave);
      window.removeEventListener('blur', handleLeave);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      <div
        ref={glowRef}
        className="fixed left-0 top-0 h-[400px] w-[400px] rounded-full opacity-0 transition-opacity duration-200 will-change-transform bg-[radial-gradient(circle,rgba(10,255,31,0.14)_0%,rgba(10,255,31,0.04)_42%,transparent_72%)]"
      />
      <div
        ref={ringRef}
        className="fixed left-0 top-0 h-8 w-8 rounded-full border border-[#0AFF1F]/75 bg-[#0AFF1F]/8 opacity-0 transition-opacity duration-150 will-change-transform"
      />
    </div>
  );
}
