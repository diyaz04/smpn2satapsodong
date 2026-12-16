"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { z } from "zod";
import { izinAksi } from "@/lib/auth";
import { berhasil, gagal, pesanError, type HasilAksi } from "@/lib/aksi";
import { hapusBerkas } from "@/lib/berkas/actions";
import { bacaTabel } from "@/lib/impor/excel";
import { KOLOM_SISWA, kunciKelas, rapikanSiswa, type SiswaImpor } from "@/lib/impor/siswa";
import type { BarisPratinjau, Pratinjau } from "@/lib/impor/tipe";
import { catatLog } from "@/lib/log";
import { supabaseServer } from "@/lib/supabase/server";

const IZIN = "siswa.kelola";
type Db = Awaited<ReturnType<typeof supabaseServer>>;
const UUID = /^[0-9a-f-]{36}$/i;
const nul = (v: string) => (v.trim() === "" ? null : v.trim());
const teks = (maks: number) => z.string().trim().max(maks, `Maksimal ${maks} karakter`).default("").transform(nul);
const angka = (nama: string, panjang?: number) =>
  z.string().trim().default("").refine((v) => v === "" || (/^\d+$/.test(v) && (!panjang || v.length === panjang)), `${nama} ${panjang ? `harus ${panjang} digit angka` : "harus angka"}`).transform(nul);

const skema = z.object({
  nama: z.string().trim().min(2, "Nama minimal 2 huruf").max(120),
  jenis_kelamin: z.enum(["L", "P"], { message: "Pilih jenis kelamin" }),
  nisn: angka("NISN", 10),
  nis: teks(30),
  nik: angka("NIK", 16),
  tempat_lahir: teks(80),
  tanggal_lahir: z.string().default("").refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Tanggal lahir tidak valid").transform(nul),
  agama: teks(30), alamat: teks(300), rt: teks(5), rw: teks(5), desa: teks(80), kecamatan: teks(80),
  nama_ayah: teks(120), nama_ibu: teks(120), nama_wali: teks(120), no_hp_ortu: teks(20), asal_sekolah: teks(120),
  tahun_masuk: z.string().default("").refine((v) => v === "" || /^(20\d\d)$/.test(v), "Tahun masuk tidak valid").transform((v) => (v ? Number(v) : null)),
  status: z.enum(["baru", "aktif", "lulus", "pindah", "keluar", "batal"]),
  catatan: teks(500),
  foto_berkas_id: z.string().default("").refine((v) => v === "" || UUID.test(v), "Foto tidak valid").transform(nul),
  kelas_id: z.string().default("").refine((v) => v === "" || UUID.test(v), "Kelas tidak valid").transform(nul),
});

async function tahunAktif(db: Db) {
  const { data } = await db.from("tahun_ajaran").select("id, nama, selesai").eq("aktif", true).maybeSingle();
  return data;
}

async function setKelas(db: Db, siswaId: string, kelasId: string | null) {
  const ta = await tahunAktif(db);
  if (!ta) return kelasId ? "Belum ada tahun ajaran aktif, kelas tidak bisa diatur." : null;
  if (!kelasId) {
    const { error } = await db.from("anggota_kelas").delete().eq("siswa_id", siswaId).eq("tahun_ajaran_id", ta.id);
    return error ? pesanError(error) : null;
  }
  const { error } = await db.from("anggota_kelas").upsert({ siswa_id: siswaId, tahun_ajaran_id: ta.id, kelas_id: kelasId }, { onConflict: "siswa_id,tahun_ajaran_id" });
  return error ? pesanError(error) : null;
}

export async function simpanSiswa(id: string | null, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  let idBaru: string | null = null;
  try {
    await izinAksi(IZIN);
    const cek = skema.safeParse(Object.fromEntries(fd));
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const { kelas_id, ...isi } = cek.data;
    const db = await supabaseServer();
    const tahunLulus = isi.status === "lulus" ? (await tahunAktif(db))?.selesai.slice(0, 4) : null;
    const baris = { ...isi, ...(isi.status === "lulus" ? { tahun_lulus: tahunLulus ? Number(tahunLulus) : new Date().getFullYear() } : {}) };

    if (id) {
      const { data: lama } = await db.from("siswa").select("foto_berkas_id").eq("id", id).maybeSingle();
      if (!lama) return gagal("Data siswa tidak ditemukan.");
      const { error } = await db.from("siswa").update(baris).eq("id", id);
      if (error) return gagal(pesanError(error).replace("Data yang sama sudah ada.", "NISN, NIK, atau NIS ini sudah dipakai siswa lain."));
      const e2 = await setKelas(db, id, kelas_id);
      if (e2) return gagal(e2);
      if (lama.foto_berkas_id && lama.foto_berkas_id !== isi.foto_berkas_id) await hapusBerkas(lama.foto_berkas_id).catch(() => {});
      await catatLog("ubah_siswa", "siswa", id);
      refresh();
      return berhasil("Data siswa disimpan.");
    }
    const { data, error } = await db.from("siswa").insert(baris).select("id").single();
    if (error) return gagal(pesanError(error).replace("Data yang sama sudah ada.", "NISN, NIK, atau NIS ini sudah dipakai siswa lain."));
    idBaru = data.id;
    const e2 = await setKelas(db, idBaru!, kelas_id);
    if (e2) return gagal(`Siswa tersimpan, tetapi kelas gagal diatur: ${e2}`);
    await catatLog("tambah_siswa", "siswa", idBaru!);
  } catch (e) {
    return gagal(pesanError(e));
  }
  redirect(`/dashboard/siswa/${idBaru}?baru=1`);
}

export async function hapusSiswa(id: string): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const db = await supabaseServer();
    const { data: s } = await db.from("siswa").select("foto_berkas_id, nama").eq("id", id).maybeSingle();
    const { error } = await db.from("siswa").delete().eq("id", id);
    if (error) return gagal(pesanError(error));
    if (s?.foto_berkas_id) await hapusBerkas(s.foto_berkas_id).catch(() => {});
    await catatLog("hapus_siswa", "siswa", id, { nama: s?.nama });
  } catch (e) {
    return gagal(pesanError(e));
  }
  redirect("/dashboard/siswa");
}

// ---------------- Impor Excel ----------------
const skemaImpor = z.array(
  z.object({
    nama: z.string().min(2).max(120), jenis_kelamin: z.enum(["L", "P"]), nisn: z.string().max(10), nis: z.string().max(30), nik: z.string().max(16),
    tempat_lahir: z.string().max(80), tanggal_lahir: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/), agama: z.string().max(30), alamat: z.string().max(300),
    rt: z.string().max(5), rw: z.string().max(5), desa: z.string().max(80), kecamatan: z.string().max(80), nama_ayah: z.string().max(120),
    nama_ibu: z.string().max(120), nama_wali: z.string().max(120), no_hp_ortu: z.string().max(20), asal_sekolah: z.string().max(120), rombel: z.string().max(30),
  }),
).max(3000);

async function petaSiswa(db: Db) {
  const { data } = await db.from("siswa").select("id, nisn, nik, nis");
  const nisn = new Map<string, string>(), nik = new Map<string, string>(), nis = new Map<string, string>();
  for (const s of data ?? []) {
    if (s.nisn) nisn.set(s.nisn, s.id);
    if (s.nik) nik.set(s.nik, s.id);
    if (s.nis) nis.set(s.nis, s.id);
  }
  // Kunci terkuat lebih dulu: NISN, lalu NIK, lalu NIS.
  return (r: { nisn: string; nik: string; nis: string }) => (r.nisn && nisn.get(r.nisn)) || (r.nik && nik.get(r.nik)) || (r.nis && nis.get(r.nis)) || null;
}

async function petaKelasAktif(db: Db) {
  const ta = await tahunAktif(db);
  if (!ta) return { ta: null, cari: () => null as string | null };
  const { data } = await db.from("kelas").select("id, tingkat, nama").eq("tahun_ajaran_id", ta.id);
  const peta = new Map<string, string>();
  for (const k of data ?? []) {
    peta.set(kunciKelas(k.nama), k.id);
    peta.set(kunciKelas(`${k.tingkat}${k.nama}`), k.id);
  }
  return { ta, cari: (rombel: string) => (rombel ? peta.get(kunciKelas(rombel)) ?? null : null) };
}

export async function pratinjauImporSiswa(fd: FormData): Promise<Pratinjau> {
  try {
    await izinAksi(IZIN);
    const berkas = fd.get("file");
    if (!(berkas instanceof File) || !berkas.size) return { ok: false, pesan: "Pilih file Excel dulu." };
    const tabel = await bacaTabel(berkas, KOLOM_SISWA);
    if (tabel.hilang.length) return { ok: false, pesan: `Kolom wajib tidak ditemukan: ${tabel.hilang.join(", ")}. Gunakan template dari tombol “Unduh template”.` };
    if (!tabel.baris.length) return { ok: false, pesan: "Tidak ada baris data di file ini." };

    const db = await supabaseServer();
    const cari = await petaSiswa(db);
    const { ta, cari: cariKelas } = await petaKelasAktif(db);
    const lihat = new Set<string>();
    const baris: BarisPratinjau[] = [];
    const bersih: SiswaImpor[] = [];
    const rombelAsing = new Set<string>();
    let baru = 0, perbarui = 0, galat = 0, peringatan = 0;

    for (const b of tabel.baris) {
      const r = rapikanSiswa(b.nilai);
      if (!r.data) {
        galat++;
        baris.push({ nomor: b.nomor, status: "galat", nama: b.nilai.nama, kunci: b.nilai.nisn, pesan: r.galat });
        continue;
      }
      const pesan = [...r.peringatan];
      const d = r.data;
      const kunci = d.nisn || d.nik || d.nis || "";
      const kunciFile = kunci ? `${kunci}` : `${d.nama.toLowerCase()}|${d.tanggal_lahir}`;
      if (lihat.has(kunciFile)) {
        galat++;
        baris.push({ nomor: b.nomor, status: "galat", nama: d.nama, kunci, pesan: ["Ganda di dalam file"] });
        continue;
      }
      lihat.add(kunciFile);
      if (d.rombel && ta && !cariKelas(d.rombel)) rombelAsing.add(d.rombel);
      const ada = cari(d);
      if (pesan.length) peringatan++;
      if (ada) perbarui++; else baru++;
      bersih.push(d);
      baris.push({ nomor: b.nomor, status: ada ? "perbarui" : "baru", nama: d.nama, kunci, pesan });
    }
    const catatan: string[] = [];
    if (!tabel.dikenali.includes("nisn")) catatan.push("Kolom NISN tidak ditemukan: siswa yang sudah ada akan dicocokkan lewat NIK/NIPD, atau dianggap baru.");
    if (baru > 0 && baris.some((x) => x.status === "baru" && !x.kunci)) catatan.push("Ada siswa tanpa NISN/NIK/NIPD. Jika file diimpor dua kali, siswa tersebut akan terdaftar ganda.");
    if (!ta) catatan.push("Belum ada tahun ajaran aktif, jadi kolom Rombel tidak bisa dipakai membagi kelas.");
    else if (rombelAsing.size) catatan.push(`Rombel berikut belum ada di Data Master → Kelas (tahun ajaran ${ta.nama}): ${[...rombelAsing].join(", ")}. Siswanya tetap diimpor tanpa kelas.`);
    catatan.push("Data siswa yang sudah ada hanya diperbarui pada kolom yang terisi di file; kolom kosong tidak menghapus data lama.");
    return { ok: true, ringkas: { baru, perbarui, galat, peringatan }, baris, muatan: JSON.stringify(bersih), catatan };
  } catch (e) {
    return { ok: false, pesan: pesanError(e) };
  }
}

export async function imporSiswa(muatan: string, opsi: Record<string, boolean>): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    let mentah: unknown;
    try { mentah = JSON.parse(muatan); } catch { return gagal("Data impor rusak. Ulangi dari awal."); }
    const cek = skemaImpor.safeParse(mentah);
    if (!cek.success) return gagal("Data impor tidak valid. Ulangi dari awal.");
    const db = await supabaseServer();
    const cari = await petaSiswa(db);
    const { ta, cari: cariKelas } = await petaKelasAktif(db);

    const tambah: Record<string, unknown>[] = [];
    const ubah: { id: string; isi: Record<string, unknown> }[] = [];
    const kelasUntuk = new Map<string, string>();
    const kolom = ["nisn", "nis", "nik", "tempat_lahir", "tanggal_lahir", "agama", "alamat", "rt", "rw", "desa", "kecamatan", "nama_ayah", "nama_ibu", "nama_wali", "no_hp_ortu", "asal_sekolah"] as const;
    for (const r of cek.data) {
      const isi: Record<string, unknown> = { nama: r.nama, jenis_kelamin: r.jenis_kelamin };
      for (const k of kolom) if (r[k]) isi[k] = r[k];
      const id = cari(r);
      const sid = id ?? randomUUID();
      if (id) ubah.push({ id, isi }); else tambah.push({ id: sid, status: "aktif", ...isi });
      const kelas = opsi.tetapkan_kelas ? cariKelas(r.rombel) : null;
      if (kelas) kelasUntuk.set(sid, kelas);
    }
    for (let i = 0; i < tambah.length; i += 200) {
      const { error } = await db.from("siswa").insert(tambah.slice(i, i + 200));
      if (error) return gagal(`Gagal menambah siswa: ${pesanError(error)}`);
    }
    for (let i = 0; i < ubah.length; i += 25) {
      const hasil = await Promise.all(ubah.slice(i, i + 25).map((u) => db.from("siswa").update(u.isi).eq("id", u.id)));
      const e = hasil.find((h) => h.error)?.error;
      if (e) return gagal(`Sebagian gagal diperbarui: ${pesanError(e)}`);
    }
    let dibagi = 0;
    if (ta && kelasUntuk.size) {
      const rows = [...kelasUntuk].map(([siswa_id, kelas_id]) => ({ siswa_id, kelas_id, tahun_ajaran_id: ta.id }));
      for (let i = 0; i < rows.length; i += 300) {
        const { error } = await db.from("anggota_kelas").upsert(rows.slice(i, i + 300), { onConflict: "siswa_id,tahun_ajaran_id" });
        if (error) return gagal(`Siswa tersimpan, tetapi pembagian kelas gagal: ${pesanError(error)}`);
      }
      dibagi = rows.length;
    }
    await catatLog("impor_siswa", "siswa", undefined, { baru: tambah.length, diperbarui: ubah.length, dibagi });
    refresh();
    return berhasil(`Selesai: ${tambah.length} siswa baru, ${ubah.length} diperbarui${dibagi ? `, ${dibagi} dimasukkan ke kelas` : ""}.`);
  } catch (e) {
    return gagal(pesanError(e));
  }
}

// ---------------- Pembagian kelas ----------------
const daftarId = (fd: FormData, nama: string) => fd.getAll(nama).map(String).filter((v) => UUID.test(v));

/** Pindahkan siswa terpilih ke satu kelas (atau kosongkan kelasnya). */
export async function tetapkanKelas(taId: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const ids = daftarId(fd, "siswa");
    const kelas = String(fd.get("kelas_id") ?? "");
    if (!ids.length) return gagal("Centang dulu siswa yang akan dipindahkan.");
    if (kelas !== "" && !UUID.test(kelas)) return gagal("Pilih kelas tujuan.");
    if (kelas === "" && fd.get("tujuan") !== "kosong") return gagal("Pilih kelas tujuan.");
    const db = await supabaseServer();
    if (kelas === "") {
      const { error } = await db.from("anggota_kelas").delete().eq("tahun_ajaran_id", taId).in("siswa_id", ids);
      if (error) return gagal(pesanError(error));
    } else {
      const { error } = await db.from("anggota_kelas").upsert(ids.map((siswa_id) => ({ siswa_id, tahun_ajaran_id: taId, kelas_id: kelas })), { onConflict: "siswa_id,tahun_ajaran_id" });
      if (error) return gagal(pesanError(error));
    }
    await catatLog("atur_kelas_siswa", "anggota_kelas", undefined, { jumlah: ids.length, kelas });
    refresh();
    return berhasil(`${ids.length} siswa dipindahkan.`);
  } catch (e) {
    return gagal(pesanError(e));
  }
}

/** Bagi otomatis siswa yang belum punya kelas ke kelas-kelas terpilih, seimbang jumlah dan L/P. */
export async function bagiOtomatis(taId: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const kelasIds = daftarId(fd, "kelas");
    const asal = String(fd.get("asal") ?? "");
    if (kelasIds.length < 1) return gagal("Pilih minimal satu kelas tujuan.");
    const db = await supabaseServer();
    const { data: kelas } = await db.from("kelas").select("id, tingkat, nama").eq("tahun_ajaran_id", taId).in("id", kelasIds);
    if (!kelas?.length || kelas.length !== kelasIds.length) return gagal("Kelas tidak valid.");

    const { data: sudah } = await db.from("anggota_kelas").select("siswa_id, kelas_id").eq("tahun_ajaran_id", taId);
    const terbagi = new Set((sudah ?? []).map((a) => a.siswa_id));
    const status = asal === "baru" ? ["baru"] : ["aktif", "baru"];
    const { data: siswa } = await db.from("siswa").select("id, nama, jenis_kelamin, status").in("status", status).order("nama").limit(3000);
    const calon = (siswa ?? []).filter((s) => !terbagi.has(s.id));
    if (!calon.length) return gagal("Tidak ada siswa yang belum punya kelas.");

    // Jumlah awal tiap kelas (L, P) agar pembagian tetap seimbang bila kelas sudah berisi.
    const jumlah = new Map(kelas.map((k) => [k.id, { total: 0, L: 0, P: 0 }]));
    const jk = new Map<string, string>((siswa ?? []).map((s) => [s.id as string, s.jenis_kelamin as string]));
    for (const a of sudah ?? []) {
      const j = jumlah.get(a.kelas_id);
      if (j) { j.total++; const g = jk.get(a.siswa_id); if (g === "L" || g === "P") j[g]++; }
    }
    const urut = [...calon].sort((a, b) => a.jenis_kelamin.localeCompare(b.jenis_kelamin) || a.nama.localeCompare(b.nama, "id"));
    const rows: { siswa_id: string; tahun_ajaran_id: string; kelas_id: string }[] = [];
    for (const s of urut) {
      const g = s.jenis_kelamin as "L" | "P";
      // Pilih kelas dengan jumlah sejenis kelamin paling sedikit, lalu total paling sedikit.
      const [pilih] = [...jumlah.entries()].sort((x, y) => x[1][g] - y[1][g] || x[1].total - y[1].total);
      pilih[1][g]++;
      pilih[1].total++;
      rows.push({ siswa_id: s.id, tahun_ajaran_id: taId, kelas_id: pilih[0] });
    }
    const { error } = await db.from("anggota_kelas").insert(rows);
    if (error) return gagal(pesanError(error));
    await catatLog("bagi_kelas_otomatis", "anggota_kelas", undefined, { jumlah: rows.length });
    refresh();
    return berhasil(`${rows.length} siswa dibagi ke ${kelas.length} kelas.`);
  } catch (e) {
    return gagal(pesanError(e));
  }
}

/** Siswa baru (status "baru") yang sudah punya kelas di tahun ajaran aktif menjadi aktif. */
export async function aktifkanSiswaBaru(): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const db = await supabaseServer();
    const ta = await tahunAktif(db);
    if (!ta) return gagal("Belum ada tahun ajaran aktif.");
    const { data: ang } = await db.from("anggota_kelas").select("siswa_id").eq("tahun_ajaran_id", ta.id);
    const ids = (ang ?? []).map((a) => a.siswa_id);
    if (!ids.length) return gagal("Belum ada siswa yang punya kelas.");
    const { data, error } = await db.from("siswa").update({ status: "aktif" }).eq("status", "baru").in("id", ids).select("id");
    if (error) return gagal(pesanError(error));
    await catatLog("aktifkan_siswa_baru", "siswa", undefined, { jumlah: data?.length ?? 0 });
    refresh();
    return berhasil(data?.length ? `${data.length} siswa baru kini berstatus aktif.` : "Tidak ada siswa baru yang perlu diaktifkan.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

// ---------------- Naik kelas & kelulusan ----------------
export async function naikKelas(asalId: string, tujuanId: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    if (asalId === tujuanId) return gagal("Tahun ajaran asal dan tujuan harus berbeda.");
    const db = await supabaseServer();
    const [{ data: kelasAsal }, { data: kelasTujuan }, { data: ta }] = await Promise.all([
      db.from("kelas").select("id").eq("tahun_ajaran_id", asalId),
      db.from("kelas").select("id").eq("tahun_ajaran_id", tujuanId),
      db.from("tahun_ajaran").select("id, selesai").eq("id", asalId).maybeSingle(),
    ]);
    const idAsal = new Set((kelasAsal ?? []).map((k) => k.id));
    const idTujuan = new Set((kelasTujuan ?? []).map((k) => k.id));

    const pindah: { siswa_id: string; tahun_ajaran_id: string; kelas_id: string }[] = [];
    const lulus: string[] = [];
    for (const idKelas of idAsal) {
      const tujuan = String(fd.get(`map_${idKelas}`) ?? "");
      if (!tujuan || tujuan === "lewati") continue;
      const { data: ang } = await db.from("anggota_kelas").select("siswa_id, siswa!inner(status)").eq("kelas_id", idKelas).eq("siswa.status", "aktif");
      const siswaIds = (ang ?? []).map((a) => a.siswa_id);
      if (tujuan === "lulus") lulus.push(...siswaIds);
      else if (idTujuan.has(tujuan)) pindah.push(...siswaIds.map((siswa_id) => ({ siswa_id, tahun_ajaran_id: tujuanId, kelas_id: tujuan })));
    }
    if (!pindah.length && !lulus.length) return gagal("Tidak ada siswa yang diproses. Pilih tujuan untuk minimal satu kelas.");

    for (let i = 0; i < pindah.length; i += 300) {
      const { error } = await db.from("anggota_kelas").upsert(pindah.slice(i, i + 300), { onConflict: "siswa_id,tahun_ajaran_id" });
      if (error) return gagal(pesanError(error));
    }
    if (lulus.length) {
      const tahun = Number((ta?.selesai ?? "").slice(0, 4)) || new Date().getFullYear();
      for (let i = 0; i < lulus.length; i += 300) {
        const { error } = await db.from("siswa").update({ status: "lulus", tahun_lulus: tahun }).in("id", lulus.slice(i, i + 300));
        if (error) return gagal(pesanError(error));
      }
    }
    await catatLog("naik_kelas", "anggota_kelas", undefined, { naik: pindah.length, lulus: lulus.length });
    refresh();
    return berhasil(`${pindah.length} siswa naik/pindah kelas, ${lulus.length} siswa dinyatakan lulus.`);
  } catch (e) {
    return gagal(pesanError(e));
  }
}
