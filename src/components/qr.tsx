import qrcode from "qrcode-generator";

/** Kode QR sebagai SVG (dibuat di server, tanpa layanan luar). */
export function Qr({ teks, ukuran = 160, label }: { teks: string; ukuran?: number; label: string }) {
  const qr = qrcode(0, "M");
  qr.addData(teks);
  qr.make();
  const n = qr.getModuleCount();
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
  return (
    <svg viewBox={`0 0 ${n + 4} ${n + 4}`} width={ukuran} height={ukuran} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width="100%" height="100%" fill="#fff" />
      <path d={d} fill="#111" />
    </svg>
  );
}
