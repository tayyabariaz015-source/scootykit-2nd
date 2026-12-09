"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-PK">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, background: "#F5F1E8", color: "#24242A" }}>
        <div style={{ textAlign: "center", padding: 28, background: "#FFFCF6", borderRadius: 24, border: "1px solid #E4DFD5" }}>
          <h1 style={{ fontSize: 30, fontWeight: 800 }}>Something went wrong</h1>
          <p style={{ color: "#686571" }}>Please refresh the page or try again shortly.</p>
          <button onClick={reset} style={{ marginTop: 16, background: "#55428B", color: "#FFFFFF", border: 0, borderRadius: 12, padding: "12px 20px", fontWeight: 700, cursor: "pointer" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
