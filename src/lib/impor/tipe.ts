// Tipe yang dipakai bersama oleh server (aksi impor) dan browser (tampilan pratinjau).

export type BarisPratinjau = {
  nomor: number;
  status: "baru" | "perbarui" | "galat";
  nama: string;
  kunci: string;
  pesan: string[];
};

export type Pratinjau =
  | { ok: false; pesan: string }
  | {
      ok: true;
      ringkas: { baru: number; perbarui: number; galat: number; peringatan: number };
      baris: BarisPratinjau[];
      /** Data bersih (JSON) yang dikirim balik saat menekan "Impor". */
      muatan: string;
      catatan: string[];
    };
