// A CORS preload cannot read a local file in Chromium. CSS can still load
// the adjacent font when someone opens docs/index.html from disk.
if (location.protocol !== "file:") {
  const font = document.createElement("link");
  font.rel = "preload";
  font.as = "font";
  font.href = "assets/inter-latin.woff2";
  font.type = "font/woff2";
  font.crossOrigin = "anonymous";
  document.head.append(font);
}

// Run before loading styles to avoid a light flash on dark-theme visits.
try {
  if (localStorage.getItem("defuss.org.theme") === "dark")
    document.documentElement.dataset.theme = "dark";
} catch {
  // Storage may be disabled or unavailable for a local file.
}
