import "server-only";
import writeExcelFile from "write-excel-file/node";

type Sel = string | number | Date | null | undefined;

/** Buat respons unduhan .xlsx dari judul kolom + baris data. */
export async function responsExcel(namaFile: string, judul: string[], baris: Sel[][], lebar?: number[]) {
  const data = [
    judul.map((j) => ({ value: j, fontWeight: "bold" as const, backgroundColor: "#DCEBDD" })),
    ...baris.map((b) => b.map((v) => (v === null || v === undefined || v === "" ? null : typeof v === "string" ? { value: v } : { value: v }))),
  ];
  const buf = await writeExcelFile(data as never, { columns: (lebar ?? judul.map(() => 18)).map((width) => ({ width })) }).toBuffer();
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${namaFile}"`,
      "Cache-Control": "no-store",
    },
  });
}
