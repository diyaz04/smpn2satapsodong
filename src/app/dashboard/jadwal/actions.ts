"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { izinAksi } from "@/lib/auth";
import { berhasil, gagal, pesanError, type HasilAksi } from "@/lib/aksi";
import { catatLog } from "@/lib/log";
import { supabaseServer } from "@/lib/supabase/server";

const IZIN = "jadwal.kelola";
const UUID = /^[0-9a-f-]{36}$/i;
const jam = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Jam tidak valid");
const uuidOpsional = z.string().default("").refine((v) => v === "" || UUID.test(v), "Pilihan tidak valid").transform((v) => (v === "" ? null : v));

const skema = z.object({
  hari: z.coerce.number().int().min(1).max(6),
  jam_mulai: jam,
  jam_selesai: jam,
  kelas_id: uuidOpsional,
  mapel_id: uuidOpsional,
  keterangan: z.string().trim().max(80).default("").transform((v) => (v === "" ? null : v)),
});

export async function tambahJadwal(semesterId: string, guruId: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const cek = skema.safeParse(Object.fromEntries(fd));
    if (!cek.success) return gagal(cek.error.issues[0].message);
    const d = cek.data;
    if (d.jam_selesai <= d.jam_mulai) return gagal("Jam selesai harus setelah jam mulai.");
    if (!d.kelas_id && !d.keterangan) return gagal("Pilih kelas, atau isi keterangan (misalnya Piket, Rapat) bila bukan jam mengajar.");
    if (d.kelas_id && !d.mapel_id) return gagal("Pilih mata pelajaran untuk jam mengajar.");
    const db = await supabaseServer();

    const { data: sem } = await db.from("semester").select("tahun_ajaran_id").eq("id", semesterId).maybeSingle();
    if (!sem) return gagal("Semester tidak ditemukan.");
    if (d.kelas_id) {
      const { data: k } = await db.from("kelas").select("tahun_ajaran_id, nama").eq("id", d.kelas_id).maybeSingle();
      if (!k || k.tahun_ajaran_id !== sem.tahun_ajaran_id) return gagal("Kelas tidak termasuk tahun ajaran semester ini.");
    }
    const { data, error } = await db.from("jadwal").insert({ semester_id: semesterId, guru_id: guruId, ...d }).select("id").single();
    if (error) return gagal(pesanError(error));

    // Peringatan (bukan larangan): kelas yang sama sudah diajar guru lain pada jam beririsan.
    let catatan = "";
    if (d.kelas_id) {
      const { data: lain } = await db
        .from("jadwal")
        .select("jam_mulai, jam_selesai, guru:guru_id(nama)")
        .eq("semester_id", semesterId).eq("kelas_id", d.kelas_id).eq("hari", d.hari).neq("id", data.id)
        .lt("jam_mulai", `${d.jam_selesai}:00`).gt("jam_selesai", `${d.jam_mulai}:00`);
      if (lain?.length) {
        const nama = lain.map((l) => (l.guru as unknown as { nama: string } | null)?.nama ?? "?").join(", ");
        catatan = ` Perhatian: pada jam yang beririsan kelas ini juga dijadwalkan untuk ${nama}.`;
      }
    }
    await catatLog("tambah_jadwal", "jadwal", data.id);
    refresh();
    return berhasil(`Jadwal ditambahkan.${catatan}`);
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function hapusJadwal(id: string): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const db = await supabaseServer();
    const { error } = await db.from("jadwal").delete().eq("id", id);
    if (error) return gagal(pesanError(error));
    await catatLog("hapus_jadwal", "jadwal", id);
    refresh();
    return berhasil("Jadwal dihapus.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

/** Salin seluruh jadwal dari satu semester ke semester lain yang masih kosong. */
export async function salinJadwal(tujuanId: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const asalId = String(fd.get("asal") ?? "");
    if (!UUID.test(asalId) || asalId === tujuanId) return gagal("Pilih semester asal yang berbeda.");
    const db = await supabaseServer();
    const [{ count }, { data: asal }, { data: semA }, { data: semT }] = await Promise.all([
      db.from("jadwal").select("id", { count: "exact", head: true }).eq("semester_id", tujuanId),
      db.from("jadwal").select("guru_id, hari, jam_mulai, jam_selesai, kelas_id, mapel_id, keterangan").eq("semester_id", asalId).limit(5000),
      db.from("semester").select("tahun_ajaran_id").eq("id", asalId).maybeSingle(),
      db.from("semester").select("tahun_ajaran_id").eq("id", tujuanId).maybeSingle(),
    ]);
    if (!semA || !semT) return gagal("Semester tidak ditemukan.");
    if (count) return gagal("Semester tujuan sudah berisi jadwal. Hapus dulu jadwalnya jika ingin menyalin ulang.");
    if (!asal?.length) return gagal("Semester asal belum punya jadwal.");

    // Beda tahun ajaran: kelas dicocokkan lewat nama (mis. 7A tetap 7A); yang tidak ada dilewati.
    let petaKelas: Map<string, string> | null = null;
    if (semA.tahun_ajaran_id !== semT.tahun_ajaran_id) {
      const [{ data: ka }, { data: kt }] = await Promise.all([
        db.from("kelas").select("id, nama").eq("tahun_ajaran_id", semA.tahun_ajaran_id),
        db.from("kelas").select("id, nama").eq("tahun_ajaran_id", semT.tahun_ajaran_id),
      ]);
      const tNama = new Map((kt ?? []).map((k) => [k.nama, k.id]));
      petaKelas = new Map((ka ?? []).flatMap((k) => (tNama.has(k.nama) ? [[k.id, tNama.get(k.nama)!] as [string, string]] : [])));
    }
    let dilewati = 0;
    const baris = asal.flatMap((j) => {
      let kelas = j.kelas_id;
      if (petaKelas && kelas) {
        kelas = petaKelas.get(kelas) ?? null;
        if (!kelas) { dilewati++; return []; }
      }
      return [{ ...j, kelas_id: kelas, semester_id: tujuanId }];
    });
    if (!baris.length) return gagal("Tidak ada jadwal yang bisa disalin (kelas tidak cocok).");
    const { error } = await db.from("jadwal").insert(baris);
    if (error) return gagal(pesanError(error));
    await catatLog("salin_jadwal", "jadwal", undefined, { dari: asalId, ke: tujuanId, jumlah: baris.length });
    refresh();
    return berhasil(`${baris.length} jadwal disalin${dilewati ? `, ${dilewati} dilewati karena kelasnya tidak ada di tahun ajaran tujuan` : ""}.`);
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function tambahPengganti(jadwalId: string, tanggal: string, _: HasilAksi, fd: FormData): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const guru = String(fd.get("guru") ?? "");
    const alasan = String(fd.get("alasan") ?? "").trim().slice(0, 120) || null;
    if (!UUID.test(guru)) return gagal("Pilih guru pengganti.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return gagal("Tanggal tidak valid.");
    const db = await supabaseServer();
    const { data: j } = await db.from("jadwal").select("guru_id").eq("id", jadwalId).maybeSingle();
    if (!j) return gagal("Jadwal tidak ditemukan.");
    if (j.guru_id === guru) return gagal("Guru pengganti tidak boleh sama dengan guru yang digantikan.");
    const { error } = await db.from("jadwal_pengganti").upsert({ jadwal_id: jadwalId, tanggal, guru_pengganti_id: guru, alasan }, { onConflict: "jadwal_id,tanggal" });
    if (error) return gagal(pesanError(error));
    await catatLog("tambah_pengganti", "jadwal_pengganti", jadwalId, { tanggal });
    refresh();
    return berhasil("Guru pengganti dicatat.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}

export async function hapusPengganti(id: string): Promise<HasilAksi> {
  try {
    await izinAksi(IZIN);
    const db = await supabaseServer();
    const { error } = await db.from("jadwal_pengganti").delete().eq("id", id);
    if (error) return gagal(pesanError(error));
    refresh();
    return berhasil("Dihapus.");
  } catch (e) {
    return gagal(pesanError(e));
  }
}
