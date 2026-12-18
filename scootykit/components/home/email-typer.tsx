"use client";

import { useEffect, useRef } from "react";

// The animated "placeholder": a miniature photographic scooty drives along the email field, the address is
// revealed right behind it, it pauses, then it reverses and the address disappears again.
// It is only an overlay: never the input's value, and the parent unmounts it the moment the field is focused
// or has text. Position, reveal and wheel spin are driven from one clock, so they always agree.
export const SAMPLE_EMAIL = "example@gmail.com";

// public/images/ui/typing-scooty.webp is cut from the approved hero sprite (frame 12). Geometry below is in that
// image's own pixels (142 x 128); the wheels are redrawn as rotating copies of it.
const SRC = "/images/ui/typing-scooty.webp";
const IMG_W = 142;
const IMG_H = 128;
const WHEELS = [
  { cx: 20.79, cy: 112.47, r: 15.53 },
  { cx: 124.74, cy: 111.47, r: 16.53 },
];
const SHOW_H = 27; // displayed height in CSS px (about 30px wide)
const U = SHOW_H / IMG_H;

const DRIVE_MS = 3400; // glide to the end of the address
const HOLD_MS = 1400; // pause with the whole address showing
const BACK_MS = 2000; // reverse, erasing it
const REST_MS = 900; // pause with an empty field

const ease = (p: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, p)));

export function EmailTyper() {
  const text = useRef<HTMLSpanElement>(null);
  const reveal = useRef<HTMLSpanElement>(null);
  const car = useRef<HTMLSpanElement>(null);
  const wheels = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const textEl = text.current;
    const revealEl = reveal.current;
    const carEl = car.current;
    if (!textEl || !revealEl || !carEl) return;
    let raf = 0;
    let t0 = 0;
    let end = textEl.offsetWidth; // how far the scooty drives: the width of the full address
    const measure = () => {
      end = textEl.offsetWidth;
    };
    document.fonts?.ready.then(measure);

    const cycle = DRIVE_MS + HOLD_MS + BACK_MS + REST_MS;
    const frame = (now: number) => {
      if (!t0) t0 = now - 500; // a short beat before the first move
      const t = (now - t0) % cycle;
      let p: number; // 0 = scooty at the start of the field, 1 = at the end of the address
      if (t < DRIVE_MS) p = ease(t / DRIVE_MS);
      else if (t < DRIVE_MS + HOLD_MS) p = 1;
      else if (t < DRIVE_MS + HOLD_MS + BACK_MS) p = 1 - ease((t - DRIVE_MS - HOLD_MS) / BACK_MS);
      else p = 0;
      const x = p * end;
      carEl.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
      revealEl.style.width = `${x.toFixed(2)}px`; // letters exist only behind the scooty
      // rolling without slipping: angle = distance / radius
      wheels.current.forEach((el, i) => {
        if (el) el.style.transform = `rotate(${((x / (WHEELS[i].r * U)) * 57.2958).toFixed(1)}deg)`;
      });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <span className="sk-typer" aria-hidden="true">
      <span ref={reveal} className="sk-typer-reveal">
        <span ref={text} className="sk-typer-text">
          {SAMPLE_EMAIL}
        </span>
      </span>
      <span ref={car} className="sk-typer-car" style={{ width: IMG_W * U, height: SHOW_H }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a 9 KB decorative sprite, sized by hand */}
        <img src={SRC} alt="" width={IMG_W * U} height={SHOW_H} draggable={false} className="sk-typer-body" />
        {WHEELS.map((w, i) => (
          <span
            key={i}
            ref={(el) => {
              wheels.current[i] = el;
            }}
            className="sk-typer-wheel"
            style={{
              left: (w.cx - w.r) * U,
              top: (w.cy - w.r) * U,
              width: w.r * 2 * U,
              height: w.r * 2 * U,
              backgroundImage: `url(${SRC})`,
              backgroundSize: `${IMG_W * U}px ${SHOW_H}px`,
              backgroundPosition: `${-(w.cx - w.r) * U}px ${-(w.cy - w.r) * U}px`,
            }}
          />
        ))}
      </span>
    </span>
  );
}
