import "server-only";
import { headers } from "next/headers";
import QRCode from "qrcode";

/**
 * Public origin of the app: explicit NEXT_PUBLIC_SITE_URL, else Vercel's production
 * domain, else the request host (local/dev). Previews therefore point at production.
 */
export async function siteOrigin() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Install link and its QR code as SVG markup (error correction H: the centre logo covers < 10 %). */
export async function installQr() {
  const url = `${await siteOrigin()}/install`;
  const svg = await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "H", margin: 0, color: { dark: "#0b1f3a", light: "#ffffff" } });
  return { url, svg };
}
