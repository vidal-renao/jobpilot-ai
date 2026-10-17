/** JobPilot AI mark: radar arcs, a navigation arrow and the green "match found" dot. */
export function LogoMark({ className = "h-10 w-10", title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 512 512" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <defs>
        <linearGradient id="jp-logo-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0b1c30" />
          <stop offset="1" stopColor="#0058be" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill="url(#jp-logo-bg)" />
      <g fill="none" stroke="#ffffff" strokeLinecap="round">
        <path d="M96 236 A180 180 0 0 1 276 416" strokeWidth="22" strokeOpacity="0.28" />
        <path d="M96 136 A280 280 0 0 1 376 416" strokeWidth="22" strokeOpacity="0.16" />
      </g>
      <path d="M352 160 L128 254 L234 280 L258 384 Z" fill="#ffffff" stroke="#ffffff" strokeWidth="18" strokeLinejoin="round" />
      <circle cx="392" cy="120" r="40" fill="#34d399" />
      <circle cx="392" cy="120" r="40" fill="none" stroke="#ffffff" strokeWidth="12" strokeOpacity="0.9" />
    </svg>
  );
}
