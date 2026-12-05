import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "ScootyKit — Upgrade Your Ride. Ride Smarter.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const file = await readFile(path.join(process.cwd(), "public/brand/scootykit-logo.png"));
  const logo = `data:image/png;base64,${file.toString("base64")}`;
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
        <div style={{ display: "flex", alignSelf: "flex-start", background: "#F5F1E8", borderRadius: 28, padding: "24px 32px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logo} alt="" width={380} height={120} />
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
