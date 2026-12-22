"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { KeyRound, MapPin, Rotate3d, Satellite, Smartphone } from "lucide-react";

// ---------------------------------------------------------------------------
// GPS Tracker Interactive Smartphone Demonstration
// ---------------------------------------------------------------------------
interface TelemetryMode {
  id: "track" | "acc" | "fence";
  tabLabel: string;
  deviceSignal: string;
  appHeader: string;
  appEvent: string;
  appDetail: string;
}

const GPS_TELEMETRY_MODES: TelemetryMode[] = [
  {
    id: "track",
    tabLabel: "Live 4G Map",
    deviceSignal: "4G Network Synced",
    appHeader: "Monitor · Live Position",
    appEvent: "Location active in app",
    appDetail: "Check your scooty's current position from the SEEWORLD app on your phone.",
  },
  {
    id: "acc",
    tabLabel: "ACC Ignition",
    deviceSignal: "ACC Wire Signal",
    appHeader: "ACC Alert · Instant Notice",
    appEvent: "Ignition state change detected",
    appDetail: "Wired ACC line alerts your phone the moment your scooty ignition is turned on.",
  },
  {
    id: "fence",
    tabLabel: "Geo-Fence",
    deviceSignal: "Boundary Monitor",
    appHeader: "Geo-Fence · Zone Active",
    appEvent: "Boundary exit notification ready",
    appDetail: "Set a parking boundary in the app to trigger an alert if your scooty moves out of range.",
  },
];

export function GpsTelemetryDemo({
  imageSrc,
  imageAlt,
  modelLabel = "SEEWORLD R12L · 4G",
}: {
  imageSrc: string;
  imageAlt: string;
  modelLabel?: string;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % GPS_TELEMETRY_MODES.length);
    }, 3800);
    return () => window.clearInterval(timer);
  }, [paused]);

  const current = GPS_TELEMETRY_MODES[activeIndex];
  const ModeIcon = current.id === "track" ? Satellite : current.id === "acc" ? KeyRound : MapPin;

  return (
    <div
      className="sk-spot-gps-stage"
      data-state={current.id}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {/* Top status strip inside visual stage */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4DFD5] bg-[#FFFCF6] px-4 py-3 sm:px-5">
        <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wide text-[#55428B]">
          <span className="sk-spot-gps-led" aria-hidden="true" />
          <span>{modelLabel}</span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAE4F8] px-2.5 py-1 text-[11px] font-semibold text-[#55428B]">
          <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
          {current.deviceSignal}
        </span>
      </div>

      {/* Large studio render of the R12L unit with its wiring harness */}
      <div className="sk-spot-gps-visual-wrap">
        <div className="sk-spot-gps-photo">
          <Image
            src={imageSrc}
            alt={imageAlt}
            fill
            loading="eager"
            sizes="(max-width: 768px) 88vw, 440px"
            className="object-contain"
          />
        </div>
      </div>

      {/* Interactive live companion demo footer */}
      <div className="border-t border-[#E4DFD5] bg-[#FFFCF6] p-4 sm:p-5">
        <div className="flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#686571]">
          <span>Tracker Unit</span>
          <span className="sk-spot-gps-link-track" aria-hidden="true">
            <span className="sk-spot-gps-link-packet" />
          </span>
          <span className="text-[#55428B]">Smartphone App</span>
        </div>

        <div
          key={current.id}
          className="sk-spot-gps-status-card mt-3 flex items-start gap-3 rounded-2xl border border-[#D5CAEF] bg-[#EAE4F8] p-3.5"
          aria-live="polite"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#55428B] text-[#D0FF00]">
            <ModeIcon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#55428B]">{current.appHeader}</p>
              <span className="rounded-md bg-[#FAF7F0] px-2 py-0.5 text-[11px] font-bold text-[#24242A]">
                {current.appEvent}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#24242A] sm:text-[13px]">{current.appDetail}</p>
          </div>
        </div>

        {/* Clickable demo mode pills */}
        <div className="mt-3 grid grid-cols-3 gap-1.5" role="tablist" aria-label="GPS tracker demonstration modes">
          {GPS_TELEMETRY_MODES.map((mode, idx) => {
            const selected = idx === activeIndex;
            return (
              <button
                key={mode.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveIndex(idx)}
                className={`rounded-xl px-2.5 py-2 text-center text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55428B] ${
                  selected
                    ? "bg-[#55428B] text-[#FAF7F0]"
                    : "bg-[#F5F1E8] text-[#24242A] hover:bg-[#EAE4F8] hover:text-[#55428B]"
                }`}
              >
                {mode.tabLabel}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Helmet Multi-Angle 3D Cursor-Hover Turntable Showcase
// ---------------------------------------------------------------------------
export interface HelmetAngle {
  id: string;
  label: string;
  featureTitle: string;
  featureDetail: string;
  src: string;
  alt: string;
}

export function HelmetOrbitStage({
  angles,
  productTitle,
}: {
  angles: HelmetAngle[];
  productTitle: string;
}) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovering, setIsHovering] = useState(false);

  const safeAngles = angles.length > 0 ? angles : [];
  const active = safeAngles[activeIndex] ?? safeAngles[0];

  function updateCursorRotation(clientX: number, clientY: number) {
    const el = stageRef.current;
    if (!el || safeAngles.length === 0) return;

    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    // Normalize cursor horizontally & vertically to [-1, 1] for slow weighted 3D tilt
    const px = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    const hx = (px - 0.5) * 2;
    const hy = (py - 0.5) * 2;

    el.style.setProperty("--hx", hx.toFixed(3));
    el.style.setProperty("--hy", hy.toFixed(3));

    // Smoothly map cursor sweep across multi-angle cutouts (front -> side -> rear -> flip-up)
    const mappedIndex = Math.min(safeAngles.length - 1, Math.floor(px * safeAngles.length));
    setActiveIndex((prev) => (prev === mappedIndex ? prev : mappedIndex));
  }

  function resetCursorTilt() {
    const el = stageRef.current;
    if (!el) return;
    el.style.setProperty("--hx", "0");
    el.style.setProperty("--hy", "0");
    setIsHovering(false);
  }

  if (!active) return null;

  return (
    <div ref={stageRef} className="sk-spot-helmet-stage" data-dragging={isHovering ? "true" : "false"}>
      {/* Clean studio header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4DFD5] bg-[#FFFCF6] px-4 py-3 sm:px-5">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-[#55428B]">
          <Rotate3d className="h-4 w-4 text-[#7B66BA]" aria-hidden="true" />
          Hover across helmet to inspect all angles
        </span>
        <span className="rounded-full bg-[#EAE4F8] px-2.5 py-1 text-[11px] font-bold text-[#55428B]">
          {active.label} View
        </span>
      </div>

      {/* Interactive 3D perspective stage */}
      <div
        className="sk-spot-helmet-viewport"
        onPointerEnter={(e) => {
          setIsHovering(true);
          updateCursorRotation(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          updateCursorRotation(e.clientX, e.clientY);
        }}
        onPointerLeave={resetCursorTilt}
      >
        <div className="sk-spot-helmet-shadow" aria-hidden="true" />
        <div className="sk-spot-helmet-rig" role="img" aria-label={`${productTitle} — ${active.label} view`}>
          {safeAngles.map((angle, idx) => (
            <div key={angle.id} className="sk-spot-helmet-frame" data-active={idx === activeIndex ? "true" : "false"}>
              <Image
                src={angle.src}
                alt={angle.alt}
                fill
                loading="eager"
                sizes="(max-width: 768px) 88vw, 460px"
                className="object-contain"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Verified feature caption + touch/keyboard angle selector */}
      <div className="border-t border-[#E4DFD5] bg-[#FFFCF6] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E4DFD5] bg-[#FAF7F0] px-3.5 py-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#7B66BA]">{active.featureTitle}</p>
            <p className="mt-0.5 text-xs font-medium text-[#24242A] sm:text-[13px]">{active.featureDetail}</p>
          </div>
          <span className="shrink-0 rounded-lg bg-[#EAE4F8] px-2.5 py-1 text-[11px] font-bold text-[#55428B]">
            {activeIndex + 1} / {safeAngles.length}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-1.5" role="tablist" aria-label="Select helmet view angle">
          {safeAngles.map((angle, idx) => {
            const selected = idx === activeIndex;
            return (
              <button
                key={angle.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => {
                  setActiveIndex(idx);
                  const el = stageRef.current;
                  if (el && safeAngles.length > 1) {
                    const tilt = (idx / (safeAngles.length - 1)) * 1.4 - 0.7;
                    el.style.setProperty("--hx", tilt.toFixed(2));
                  }
                }}
                className={`rounded-xl px-2 py-2 text-center text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#55428B] ${
                  selected
                    ? "bg-[#55428B] text-[#FAF7F0]"
                    : "bg-[#F5F1E8] text-[#24242A] hover:bg-[#EAE4F8] hover:text-[#55428B]"
                }`}
              >
                {angle.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
