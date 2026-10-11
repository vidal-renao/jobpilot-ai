"use client";

export function ReloadButton({ label }: { label: string }) {
  return <button type="button" onClick={() => window.location.reload()} className="rounded-xl bg-[#0058be] px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800">{label}</button>;
}
