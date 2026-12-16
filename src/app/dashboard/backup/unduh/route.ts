import { penggunaSaatIni } from "@/lib/auth";
import { buatBackupExcel } from "@/lib/backup";
import { KUNCI_BACKUP } from "@/lib/backup-inti";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export const maxDuration = 60;

/** Unduh backup Excel. Hanya admin. Mencatat waktu unduhan terakhir (untuk pengingat mingguan) dan log aktivitas. */
export async function GET() {
  const p = await penggunaSaatIni();
  if (!p) return new Response("Harus login.", { status: 401 });
  if (p.peran !== "admin") return new Response("Hanya admin yang dapat mengunduh backup.", { status: 403 });
  try {
    const { buffer, jumlah } = await buatBackupExcel();
    const waktu = new Date().toISOString();
    await supabaseAdmin().from("pengaturan").upsert({ kunci: KUNCI_BACKUP, nilai: { terakhir: waktu, oleh: p.nama } }, { onConflict: "kunci" });
    const db = await supabaseServer();
    await db.from("log_aktivitas").insert({ aksi: "backup.unduh", entitas: "sistem", detail: { jumlah } });
    const tgl = waktu.slice(0, 10);
    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="backup-smpn-satap2-${tgl}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("backup gagal:", e);
    return new Response("Backup gagal dibuat. Coba lagi.", { status: 500 });
  }
}
