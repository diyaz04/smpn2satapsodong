export const NAMA_HARI = ["", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] as const;
/** "07:00:00" → "07:00" */
export const jamPendek = (j: string) => j.slice(0, 5);
