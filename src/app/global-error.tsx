"use client";

// Last-resort fallback when the root layout itself fails — replaces the
// whole document, so it can't rely on the app's CSS.
export default function GlobalError() {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          fontFamily: "-apple-system, system-ui, sans-serif",
          textAlign: "center",
          padding: 24,
        }}
      >
        <p style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Something went wrong</p>
        <p style={{ fontSize: 14, color: "#666", margin: 0 }}>GIFT hit a snag loading.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            border: 0,
            borderRadius: 8,
            padding: "10px 20px",
            fontSize: 14,
            fontWeight: 500,
            background: "#111",
            color: "#fff",
          }}
        >
          Reload
        </button>
      </body>
    </html>
  );
}
