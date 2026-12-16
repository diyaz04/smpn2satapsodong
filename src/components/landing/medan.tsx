import { kelasInput } from "@/components/form";
import { Label } from "@/components/ui";
import type { Bidang } from "@/lib/landing/bidang";
import { EditorMarkdown } from "./editor-markdown";
import { PilihGambar } from "./pilih-gambar";

/**
 * Menggambar satu bidang isian sesuai definisinya.
 * `nilai` = nilai tersimpan; untuk bidang gambar, `gambar` berisi { id, url }.
 */
export function Medan({
  b,
  nilai,
  gambar,
}: {
  b: Bidang;
  nilai?: string;
  gambar?: { id?: string | null; url?: string | null };
}) {
  const umum = { name: b.nama, required: b.wajib, placeholder: b.placeholder } as const;
  switch (b.tipe) {
    case "gambar":
      return <PilihGambar name={`${b.nama}_berkas_id`} label={b.label} catatan={b.catatan} awalId={gambar?.id} awalUrl={gambar?.url} />;
    case "markdown":
      return (
        <div>
          <span className="mb-1.5 block text-sm font-semibold">{b.label}</span>
          <EditorMarkdown name={b.nama} defaultValue={nilai ?? ""} maks={b.maks} rows={b.maks && b.maks > 3000 ? 12 : 7} />
          {b.catatan ? <span className="mt-1 block text-xs text-muted">{b.catatan}</span> : null}
        </div>
      );
    case "area":
      return (
        <Label teks={b.label} catatan={b.catatan}>
          <textarea {...umum} defaultValue={nilai ?? ""} rows={3} maxLength={b.maks} className={kelasInput} />
        </Label>
      );
    case "pilih":
      return (
        <Label teks={b.label} catatan={b.catatan}>
          <select name={b.nama} defaultValue={nilai ?? b.pilihan?.[0]?.nilai ?? ""} className={kelasInput}>
            {(b.pilihan ?? []).map((p) => (
              <option key={p.nilai} value={p.nilai}>{p.label}</option>
            ))}
          </select>
        </Label>
      );
    default:
      return (
        <Label teks={b.label} catatan={b.catatan}>
          <input
            {...umum}
            type={b.tipe === "email" ? "email" : "text"}
            inputMode={b.tipe === "angka" ? "decimal" : b.tipe === "email" ? "email" : undefined}
            defaultValue={nilai ?? ""}
            maxLength={b.maks}
            className={kelasInput}
          />
        </Label>
      );
  }
}
