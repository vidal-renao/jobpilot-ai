import type { MetadataRoute } from "next";

/** Web App Manifest: installable on Android, iOS/iPadOS, Windows, macOS and ChromeOS. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "JobPilot AI",
    short_name: "JobPilot",
    description: "Ofertas compatibles, CV y carta en el idioma de cada oferta, y seguimiento de tus candidaturas.",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#f7f9fb",
    theme_color: "#0058be",
    lang: "es",
    dir: "ltr",
    categories: ["productivity", "business"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Ofertas", url: "/jobs?source=pwa", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Bandeja de candidaturas", short_name: "Bandeja", url: "/applications/inbox?source=pwa", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Mis candidaturas", short_name: "Candidaturas", url: "/applications?source=pwa", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
