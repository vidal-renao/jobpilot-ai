/** QR code with the app icon in the centre. `svg` is generated server-side by `qrcode` from our own URL. */
export function QrTile({ svg, label, className = "" }: { svg: string; label: string; className?: string }) {
  return (
    <figure className={`flex flex-col items-center gap-2 ${className}`}>
      <div className="relative rounded-2xl bg-white p-3 shadow-lg shadow-slate-950/20 ring-1 ring-black/5">
        <div role="img" aria-label={label} className="h-32 w-32 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
        {/* eslint-disable-next-line @next/next/no-img-element -- tiny static icon; next/image adds nothing here */}
        <img src="/icons/icon-192.png" alt="" width={30} height={30} className="absolute left-1/2 top-1/2 h-[30px] w-[30px] -translate-x-1/2 -translate-y-1/2 rounded-lg ring-[3px] ring-white" />
      </div>
    </figure>
  );
}
