"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { InputInti, InputTambahan } from "@/components/spmb/isian";
import { UnggahBerkas } from "@/components/unggah-berkas";
import { FIELD_INTI } from "@/lib/spmb/inti";
import type { DataSpmbPublik } from "@/lib/spmb/pengaturan";
import type { HasilDaftar } from "@/lib/spmb/tipe";
import { syaratUntukJalur } from "@/lib/spmb/validasi";
import { cekNisnSpmb, daftarSpmb, mintaTandaTanganSpmb, simpanBerkasSpmb } from "../actions";

const LANGKAH = ["Jalur", "Data diri", "Orang tua & alamat", "Berkas", "Periksa & kirim"];
const KUNCI_DRAFT = "spmb-draft-v1";

export function FormDaftar({ data }: { data: DataSpmbPublik }) {
  const form = useRef<HTMLFormElement>(null);
  const [langkah, setLangkah] = useState(0);
  const [jalurId, setJalurId] = useState("");
  const [berkas, setBerkas] = useState<Record<string, { id: string; nama: string }>>({});
  const [galat, setGalat] = useState<string | null>(null);
  const [nisnAda, setNisnAda] = useState(false);
  const [ringkas, setRingkas] = useState<[string, string][]>([]);
  const [hasil, jalankan, kirim] = useActionState(daftarSpmb as (s: HasilDaftar, f: FormData) => Promise<HasilDaftar>, null);

  const jalur = data.jalur.find((j) => j.id === jalurId);
  const syarat = jalur ? syaratUntukJalur(data.syarat, jalur.id) : [];

  // Pulihkan draft yang tersimpan di perangkat ini (tanpa berkas).
  useEffect(() => {
    try {
      const d = JSON.parse(localStorage.getItem(KUNCI_DRAFT) ?? "null") as { nilai: Record<string, string>; jalurId: string } | null;
      if (!d) return;
      const f = form.current;
      if (!f) return;
      requestAnimationFrame(() => {
        if (data.jalur.some((j) => j.id === d.jalurId)) setJalurId(d.jalurId);
        for (const [k, v] of Object.entries(d.nilai)) {
          const el = f.elements.namedItem(k);
          if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) el.value = v;
        }
      });
    } catch { /* draft rusak diabaikan */ }
  }, [data.jalur]);

  function simpanDraft(jalurBaru?: string) {
    const f = form.current;
    if (!f) return;
    const nilai: Record<string, string> = {};
    for (const [k, v] of new FormData(f)) if (typeof v === "string" && !k.startsWith("berkas_") && !k.startsWith("cf-") && !k.startsWith("$") && k !== "jalur_id") nilai[k] = v;
    try { localStorage.setItem(KUNCI_DRAFT, JSON.stringify({ nilai, jalurId: jalurBaru ?? jalurId })); } catch { /* penyimpanan penuh */ }
  }

  useEffect(() => {
    if (hasil?.ok) { try { localStorage.removeItem(KUNCI_DRAFT); } catch { /* abaikan */ } }
  }, [hasil]);

  function periksaLangkah(n: number): string | null {
    if (n === 0 && !jalurId) return "Pilih salah satu jalur pendaftaran.";
    const f = form.current;
    if (f) {
      for (const el of f.querySelectorAll<HTMLInputElement>(`[data-langkah="${n}"] input, [data-langkah="${n}"] select, [data-langkah="${n}"] textarea`)) {
        if (!el.checkValidity()) { el.reportValidity(); return "Lengkapi isian yang ditandai."; }
      }
    }
    if (n === 3) {
      const kurang = syarat.find((s) => s.wajib && !berkas[s.id]);
      if (kurang) return `Berkas "${kurang.label}" belum diunggah.`;
    }
    if (n === 1 && nisnAda) return "NISN ini sudah terdaftar. Periksa kembali, atau gunakan menu Cek Status.";
    return null;
  }

  function lanjut() {
    const g = periksaLangkah(langkah);
    setGalat(g);
    if (g) return;
    if (langkah === 3) {
      const f = form.current!;
      const fd = new FormData(f);
      const baris: [string, string][] = [["Jalur", jalur?.nama ?? "-"]];
      for (const i of FIELD_INTI) {
        const v = String(fd.get(i.nama) ?? "");
        if (v) baris.push([i.label, i.tipe === "jk" ? (v === "L" ? "Laki-laki" : "Perempuan") : v]);
      }
      for (const t of data.field) { const v = String(fd.get(`tambahan_${t.kunci}`) ?? ""); if (v) baris.push([t.label, v]); }
      for (const s of syarat) if (berkas[s.id]) baris.push([s.label, berkas[s.id].nama]);
      setRingkas(baris);
    }
    setLangkah((n) => n + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (hasil?.ok && hasil.nomor) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl border border-brand-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-brand-100 text-2xl text-brand-800">✓</div>
        <h2 className="text-2xl font-extrabold">Pendaftaran berhasil dikirim</h2>
        <p className="mt-2 text-muted">Simpan nomor pendaftaran berikut. Nomor ini dan tanggal lahir dipakai untuk mengecek status.</p>
        <p className="my-5 rounded-2xl bg-brand-50 py-4 text-3xl font-extrabold tracking-wide text-brand-800">{hasil.nomor}</p>
        <form method="post" action="/spmb/bukti" className="flex flex-wrap justify-center gap-3">
          <input type="hidden" name="nomor" value={hasil.nomor} />
          <input type="hidden" name="tanggal_lahir" value={hasil.tgl} />
          <button className="rounded-xl bg-brand-800 px-5 py-3 font-bold text-white hover:bg-brand-700">Unduh bukti pendaftaran (PDF)</button>
          <a href="/spmb/status" className="rounded-xl border border-line px-5 py-3 font-bold hover:bg-paper">Cek status</a>
        </form>
        <p className="mt-5 text-sm text-muted">Panitia akan memeriksa berkas Anda. Pantau perkembangannya lewat halaman Cek Status.</p>
      </div>
    );
  }

  return (
    <form
      ref={form}
      action={jalankan}
      onChange={(e) => { if ((e.target as unknown as HTMLInputElement).name !== "pilih_jalur") simpanDraft(); }}
      onSubmit={(e) => { if (langkah < LANGKAH.length - 1) { e.preventDefault(); lanjut(); } }}
      className="mx-auto max-w-3xl"
    >
      <ol className="mb-8 flex items-center gap-1 overflow-x-auto pb-2 text-xs font-bold">
        {LANGKAH.map((n, i) => (
          <li key={n} className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 ${i === langkah ? "bg-brand-800 text-white" : i < langkah ? "bg-brand-100 text-brand-800" : "bg-paper text-muted"}`}>
            <span className="grid size-5 place-items-center rounded-full bg-white/25">{i + 1}</span>{n}
          </li>
        ))}
      </ol>

      <input type="hidden" name="jalur_id" value={jalurId} />
      {/* Kolom jebakan anti-robot: jangan diisi. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Situs web<input name="situs_web" tabIndex={-1} autoComplete="off" /></label></div>
      {syarat.map((s) => (berkas[s.id] ? <input key={s.id} type="hidden" name={`berkas_${s.id}`} value={berkas[s.id].id} /> : null))}

      <section hidden={langkah !== 0} data-langkah="0" className="space-y-3">
        <h2 className="text-xl font-extrabold">Pilih jalur pendaftaran</h2>
        {data.jalur.map((j) => (
          <label key={j.id} className={`block cursor-pointer rounded-2xl border-2 bg-white p-5 transition ${jalurId === j.id ? "border-brand-700 ring-4 ring-brand-500/15" : "border-line hover:border-brand-300"}`}>
            <input type="radio" name="pilih_jalur" className="sr-only" checked={jalurId === j.id} onChange={() => { setJalurId(j.id); setBerkas({}); simpanDraft(j.id); }} />
            <b className="text-lg">{j.nama}</b>
            {j.kuota ? <span className="ml-2 text-sm text-muted">Kuota {j.kuota}</span> : null}
            {j.deskripsi ? <p className="mt-1 text-sm text-muted">{j.deskripsi}</p> : null}
            {j.persyaratan ? <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm">{j.persyaratan.split("\n").filter(Boolean).map((p, i) => <li key={i}>{p}</li>)}</ul> : null}
          </label>
        ))}
      </section>

      <section hidden={langkah !== 1} data-langkah="1" className="space-y-4">
        <h2 className="text-xl font-extrabold">Data calon peserta didik</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELD_INTI.filter((f) => f.bagian === "diri").map((f) => (
            <InputInti key={f.nama} f={f} onNisn={async (v) => setNisnAda(/^\d{10}$/.test(v) ? (await cekNisnSpmb(v)).ada : false)} />
          ))}
        </div>
        {nisnAda ? <p role="alert" className="rounded-xl bg-alert/10 px-4 py-3 text-sm font-medium text-alert">NISN ini sudah terdaftar. Gunakan menu Cek Status untuk melihat pendaftaran Anda.</p> : null}
      </section>

      <section hidden={langkah !== 2} data-langkah="2" className="space-y-4">
        <h2 className="text-xl font-extrabold">Orang tua & alamat</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELD_INTI.filter((f) => f.bagian === "ortu").map((f) => <InputInti key={f.nama} f={f} />)}
          {data.field.map((f) => <InputTambahan key={f.kunci} f={f} />)}
        </div>
      </section>

      <section hidden={langkah !== 3} data-langkah="3" className="space-y-4">
        <h2 className="text-xl font-extrabold">Unggah berkas</h2>
        <p className="text-sm text-muted">Foto langsung dari kamera HP boleh. Pastikan tulisan terbaca jelas. Format JPG, PNG, WEBP, atau PDF, maksimal 5 MB per berkas.</p>
        {syarat.length === 0 ? <p className="rounded-xl bg-paper p-4 text-sm text-muted">Jalur ini tidak memerlukan unggahan berkas.</p> : null}
        {syarat.map((s) => (
          <div key={s.id} className="rounded-2xl border border-line bg-white p-4">
            <p className="mb-2 font-bold">{s.label} {s.wajib ? <span className="text-alert">*</span> : <span className="text-xs font-normal text-muted">(opsional)</span>}</p>
            <UnggahBerkas
              jenis="berkas_spmb"
              label={berkas[s.id] ? "Ganti berkas" : "Pilih berkas"}
              aksi={{ minta: mintaTandaTanganSpmb, simpan: simpanBerkasSpmb }}
              onSelesai={(b) => setBerkas((x) => ({ ...x, [s.id]: { id: b.id, nama: b.nama ?? "berkas" } }))}
            />
            {berkas[s.id] ? <p className="mt-2 text-sm font-medium text-brand-700">✓ {berkas[s.id].nama}</p> : null}
          </div>
        ))}
      </section>

      <section hidden={langkah !== 4} data-langkah="4" className="space-y-4">
        <h2 className="text-xl font-extrabold">Periksa kembali data Anda</h2>
        <dl className="divide-y divide-line rounded-2xl border border-line bg-white text-sm">
          {ringkas.map(([k, v]) => (
            <div key={k} className="grid gap-1 px-4 py-2.5 sm:grid-cols-[200px_1fr]"><dt className="text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>
          ))}
        </dl>
        <p className="text-sm text-muted">Dengan mengirim, Anda menyatakan data di atas benar. Data hanya dipakai untuk keperluan penerimaan murid baru.</p>
      </section>

      {galat ? <p role="alert" className="mt-4 rounded-xl bg-alert/10 px-4 py-3 text-sm font-medium text-alert">{galat}</p> : null}
      {hasil && !hasil.ok ? <p role="alert" className="mt-4 rounded-xl bg-alert/10 px-4 py-3 text-sm font-medium text-alert">{hasil.pesan}</p> : null}

      <div className="mt-6 flex justify-between gap-3">
        <button type="button" disabled={langkah === 0 || kirim} onClick={() => { setGalat(null); setLangkah((n) => n - 1); }} className="rounded-xl border border-line px-5 py-3 font-bold hover:bg-paper disabled:invisible">← Kembali</button>
        {langkah < LANGKAH.length - 1 ? (
          <button type="button" onClick={lanjut} className="rounded-xl bg-brand-800 px-6 py-3 font-bold text-white hover:bg-brand-700">Lanjut →</button>
        ) : (
          <button disabled={kirim} className="rounded-xl bg-gold px-6 py-3 font-extrabold text-brand-950 hover:brightness-95 disabled:opacity-60">{kirim ? "Mengirim…" : "Kirim pendaftaran"}</button>
        )}
      </div>
    </form>
  );
}
