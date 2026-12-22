"use client";

import { useEffect, useRef } from "react";
import { LogoMark } from "@/components/ui/logo";
import { pauseWhenHidden } from "./pause-when-hidden";

// The storefront hero's rider sprite (git-tracked). Without it the official logo mark rides instead.
const HAS_RIDER = process.env.NEXT_PUBLIC_SK_HERO_RIDER === "1";

export const BADGE_RING_TEXT = "SCOOTYKIT • EVERYTHING YOUR SCOOTY NEEDS • ";

// Ring geometry in viewBox units (the badge is 100 x 100): a purple band from r = 37 to r = 50.
const TEXT_RADIUS = 40.6; // baseline of the lettering; capitals reach about r = 46
const TEXT_PATH = `M ${50 - TEXT_RADIUS} 50 a ${TEXT_RADIUS} ${TEXT_RADIUS} 0 1 1 ${2 * TEXT_RADIUS} 0 a ${TEXT_RADIUS} ${TEXT_RADIUS} 0 1 1 ${-2 * TEXT_RADIUS} 0`;
const TEXT_LENGTH = Math.floor(2 * Math.PI * TEXT_RADIUS * 10) / 10;

/**
 * The round logo in the centre of the dashboard hero. Only the outer ring turns (anticlockwise, see
 * globals.css .sk-badge-*); inside it the rider glides and bounces over a moving road. Same size as the
 * plain logo circle it replaces. Paused while the tab is hidden, still with reduced motion.
 */
export function LogoBadge() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => (ref.current ? pauseWhenHidden(document, ref.current) : undefined), []);

  return (
    <span
      ref={ref}
      data-badge
      className="sk-badge relative block h-20 w-20 rounded-full md:h-24 md:w-24 xl:h-28 xl:w-28"
    >
      <svg data-ring viewBox="0 0 100 100" className="sk-badge-ring absolute inset-0 h-full w-full">
        <circle cx="50" cy="50" r="43.5" fill="none" stroke="#5c4286" strokeWidth="13" />
        <circle cx="50" cy="50" r="38.4" fill="none" stroke="#d0ff00" strokeOpacity="0.65" strokeWidth="1.1" strokeLinecap="round" strokeDasharray="0 1" pathLength={60} />
        <path id="sk-badge-ring-path" d={TEXT_PATH} fill="none" />
        <text fill="#d0ff00" fontSize="7.4" fontWeight="800" style={{ whiteSpace: "pre" }}>
          <textPath href="#sk-badge-ring-path" textLength={TEXT_LENGTH} lengthAdjust="spacing">
            {BADGE_RING_TEXT}
          </textPath>
        </text>
      </svg>

      <span data-disc className="absolute inset-[13%] overflow-hidden rounded-full bg-card">
        <span className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgb(213_202_239/0.6),transparent_72%)]" />
        {/* Soft speed lines behind the rider */}
        <span className="absolute inset-0">
          <span className="sk-badge-speed absolute left-[3%] top-[32%] h-[2.6%] w-[30%] rounded-full bg-purple-500/60" />
          <span className="sk-badge-speed absolute left-[1%] top-[47%] h-[2.6%] w-[36%] rounded-full bg-purple-500/60" />
          <span className="sk-badge-speed absolute left-[5%] top-[62%] h-[2.6%] w-[26%] rounded-full bg-purple-500/60" />
        </span>
        {/* The road: dashes that keep moving left under the wheels */}
        <span className="sk-badge-road absolute left-0 top-[86%] h-[2.4%] w-[200%] text-purple-800/45" />
        {HAS_RIDER ? (
          <span className="sk-badge-glide absolute left-[11%] top-[5%] aspect-[573/587] w-[78%]">
            <span className="absolute bottom-[0.5%] left-[10%] right-[8%] h-[6%] rounded-[50%] bg-[radial-gradient(closest-side,rgb(36_36_42/0.28),transparent)]" />
            <span className="sk-badge-bounce absolute inset-0">
              <span data-rider className="sk-badge-rider absolute inset-0" />
            </span>
          </span>
        ) : (
          <span className="sk-badge-glide absolute inset-[18%]">
            <span data-rider className="sk-badge-bounce block h-full w-full">
              <LogoMark className="h-full w-full rounded-2xl" />
            </span>
          </span>
        )}
      </span>
    </span>
  );
}
