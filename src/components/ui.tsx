// Komponen tampilan sederhana untuk halaman dashboard (bisa dipakai di Server Component).

export function JudulHalaman({ judul, sub, aksi }: { judul: string; sub?: string; aksi?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{judul}</h1>
        {sub ? <p className="mt-1 text-sm text-muted">{sub}</p> : null}
      </div>
      {aksi}
    </div>
  );
}

export function Kartu({ judul, children, className = "" }: { judul?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line bg-white p-5 shadow-sm ${className}`}>
      {judul ? <h2 className="mb-4 font-bold">{judul}</h2> : null}
      {children}
    </section>
  );
}

export function Label({ teks, children, catatan }: { teks: string; children: React.ReactNode; catatan?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{teks}</span>
      {children}
      {catatan ? <span className="mt-1 block text-xs text-muted">{catatan}</span> : null}
    </label>
  );
}

export function Lencana({ children, warna = "hijau" }: { children: React.ReactNode; warna?: "hijau" | "emas" | "merah" | "abu" }) {
  const gaya = {
    hijau: "bg-brand-50 text-brand-800",
    emas: "bg-gold/20 text-gold-dark",
    merah: "bg-alert/10 text-alert",
    abu: "bg-paper text-muted",
  }[warna];
  return <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${gaya}`}>{children}</span>;
}

export function Kosong({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">{children}</p>;
}

export function Tabel({ kepala, children }: { kepala: string[]; children: React.ReactNode }) {
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full min-w-[560px] text-left text-sm">
        <thead>
          <tr className="border-y border-line bg-paper text-xs uppercase tracking-wide text-muted">
            {kepala.map((k, i) => (
              <th key={i} className="px-5 py-2.5 font-semibold">{k}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export const sel = "px-5 py-3 align-middle";
