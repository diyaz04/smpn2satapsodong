import Link from "next/link";

/** Deretan tombol untuk memilih kelas (tautan ?kelas=). */
export function PilihKelas({ daftar, dipilih, dasar }: { daftar: { id: string; nama: string }[]; dipilih: string; dasar: string }) {
  return (
    <div className="mb-4 flex flex-wrap gap-1.5">
      {daftar.map((k) => (
        <Link key={k.id} href={`${dasar}${dasar.endsWith("?") ? "" : dasar.includes("?") ? "&" : "?"}kelas=${k.id}`} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${k.id === dipilih ? "bg-brand-800 text-white" : "bg-paper text-muted hover:bg-line"}`}>{k.nama}</Link>
      ))}
    </div>
  );
}
