import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FormAksi, kelasInput, TombolKirim, TombolKonfirmasi } from "@/components/form";
import { JudulHalaman, Kartu, Label, Lencana } from "@/components/ui";
import { wajibIzin } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { hapusAkun, simpanIzinTambahan, ubahAkun } from "../actions";
import { TombolResetPassword } from "../komponen";

export const metadata: Metadata = { title: "Atur Akun" };

export default async function AturAkun({ params }: PageProps<"/dashboard/pengguna/[id]">) {
  const saya = await wajibIzin("pengguna.kelola");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await supabaseServer();
  const [{ data: u }, { data: izin }, { data: dariPeran }, { data: tambahan }, { data: kelas }] = await Promise.all([
    supabase.from("profil").select("id, nama_lengkap, email, peran, aktif").eq("id", id).maybeSingle(),
    supabase.from("izin").select("kode, nama, keterangan, grup, urutan").order("grup").order("urutan"),
    supabase.from("izin_peran").select("peran, izin_kode"),
    supabase.from("izin_pengguna").select("izin_kode").eq("user_id", id),
    supabase.from("kelas").select("nama, tahun_ajaran!inner(aktif)").eq("wali_kelas_id", id).eq("tahun_ajaran.aktif", true),
  ]);
  if (!u) notFound();

  const waliKelas = kelas?.[0]?.nama ?? null;
  const bawaan = new Set(
    (dariPeran ?? [])
      .filter((r) => r.peran === u.peran || (waliKelas && r.peran === "wali_kelas"))
      .map((r) => r.izin_kode),
  );
  const punyaTambahan = new Set((tambahan ?? []).map((r) => r.izin_kode));
  const grup = new Map<string, NonNullable<typeof izin>>();
  for (const i of izin ?? []) grup.set(i.grup, [...(grup.get(i.grup) ?? []), i]);
  const diriSendiri = u.id === saya.id;

  return (
    <>
      <Link href="/dashboard/pengguna" className="mb-3 inline-block text-sm font-semibold text-brand-700 hover:underline">
        ← Semua akun
      </Link>
      <JudulHalaman judul={u.nama_lengkap} sub={u.email ?? ""} />

      <div className="grid items-start gap-6 xl:grid-cols-[380px_1fr]">
        <div className="space-y-6">
          <Kartu judul="Data akun">
            <FormAksi aksi={ubahAkun.bind(null, u.id)}>
              <Label teks="Nama lengkap">
                <input name="nama_lengkap" defaultValue={u.nama_lengkap} required className={kelasInput} />
              </Label>
              <Label teks="Peran">
                <select name="peran" defaultValue={u.peran} disabled={diriSendiri} className={kelasInput}>
                  <option value="guru">Guru</option>
                  <option value="bk">Guru BK</option>
                  <option value="kepsek">Kepala Sekolah</option>
                  <option value="admin">Admin / Operator</option>
                </select>
                {diriSendiri ? <input type="hidden" name="peran" value={u.peran} /> : null}
              </Label>
              <Label teks="Status" catatan="Akun nonaktif tidak bisa login, datanya tetap tersimpan.">
                <select name="aktif" defaultValue={u.aktif ? "ya" : "tidak"} disabled={diriSendiri} className={kelasInput}>
                  <option value="ya">Aktif</option>
                  <option value="tidak">Nonaktif</option>
                </select>
                {diriSendiri ? <input type="hidden" name="aktif" value="ya" /> : null}
              </Label>
              <p className="text-sm text-muted">
                Wali kelas: {waliKelas ? <Lencana warna="emas">{waliKelas}</Lencana> : "–"}{" "}
                <Link href="/dashboard/master/kelas" className="text-xs font-semibold text-brand-700 underline">atur</Link>
              </p>
              <TombolKirim>Simpan</TombolKirim>
            </FormAksi>
          </Kartu>

          {!diriSendiri ? (
            <Kartu judul="Keamanan">
              <TombolResetPassword id={u.id} />
              <div className="mt-5 border-t border-line pt-4">
                <p className="mb-2 text-sm text-muted">Menghapus akun bersifat permanen. Jika guru pindah tugas, cukup nonaktifkan.</p>
                <TombolKonfirmasi
                  aksi={hapusAkun.bind(null, u.id)}
                  label="Hapus akun permanen"
                  pesan={`Hapus akun ${u.email} secara permanen? Tindakan ini tidak bisa dibatalkan.`}
                />
              </div>
            </Kartu>
          ) : null}
        </div>

        <Kartu judul="Hak akses">
          {u.peran === "admin" ? (
            <p className="rounded-xl bg-gold/10 p-4 text-sm">Admin / Operator otomatis memiliki semua hak akses.</p>
          ) : (
            <FormAksi aksi={simpanIzinTambahan.bind(null, u.id)} className="space-y-5">
              <p className="text-sm text-muted">
                Centang abu-abu = bawaan dari peran{waliKelas ? " / wali kelas" : ""}. Centang lainnya untuk memberi akses tambahan
                (misalnya panitia SPMB, guru piket, atau penginput pelanggaran).
              </p>
              {[...grup.entries()].map(([nama, daftar]) => (
                <fieldset key={nama}>
                  <legend className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">{nama}</legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {daftar.map((i) => {
                      const dariPeranIni = bawaan.has(i.kode);
                      return (
                        <label
                          key={i.kode}
                          className={`flex gap-3 rounded-xl border p-3 text-sm ${dariPeranIni ? "border-line bg-paper text-muted" : "border-line hover:border-brand-500"}`}
                        >
                          <input
                            type="checkbox"
                            name={dariPeranIni ? undefined : "izin"}
                            value={i.kode}
                            defaultChecked={dariPeranIni || punyaTambahan.has(i.kode)}
                            disabled={dariPeranIni}
                            className="mt-0.5 size-4 accent-brand-700"
                          />
                          <span>
                            <span className="block font-semibold">{i.nama}</span>
                            {i.keterangan ? <span className="block text-xs text-muted">{i.keterangan}</span> : null}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
              <TombolKirim>Simpan hak akses</TombolKirim>
            </FormAksi>
          )}
        </Kartu>
      </div>
    </>
  );
}
