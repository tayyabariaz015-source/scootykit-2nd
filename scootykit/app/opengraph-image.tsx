import { ImageResponse } from "next/og";

export const alt = "ScootyKit — Upgrade Your Ride. Ride Smarter.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "#55428B",
          color: "#FAF7F0",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <svg width="96" height="96" viewBox="0 0 48 48">
            <rect width="48" height="48" rx="12" fill="#D0FF00" />
            <circle cx="25.5" cy="14" r="4.2" fill="#55428B" />
            <path
              d="M16 28.5c4.5-3.2 10.8-4.1 16.5-2.1l-3-7.4h4.5"
              fill="none"
              stroke="#55428B"
              strokeWidth="3.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M13 33c5.5-2.6 13.8-2.9 22 0" fill="none" stroke="#24242A" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="15.5" cy="36" r="2.8" fill="#55428B" />
            <circle cx="33" cy="36" r="2.8" fill="#55428B" />
          </svg>
          <div style={{ display: "flex", fontSize: 64, fontWeight: 800, letterSpacing: -2 }}>
            Scooty<span style={{ color: "#D0FF00" }}>Kit</span>
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", columnGap: 20, marginTop: 48, fontSize: 74, fontWeight: 800, letterSpacing: -2, lineHeight: 1.05 }}>
          <span>Upgrade Your Ride.</span>
          <span style={{ color: "#D0FF00" }}>Ride Smarter.</span>
        </div>
        <div style={{ marginTop: 24, fontSize: 32, color: "#EAE4F8" }}>
          Premium electric scooty &amp; scooter accessories in Pakistan
        </div>
      </div>
    ),
    size,
  );
}
