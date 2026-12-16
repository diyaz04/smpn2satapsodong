import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { env } from "@/lib/env";
import type { AturanUnggah } from "./jenis";

function siapkan() {
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!env.cloudName || !apiKey || !apiSecret) {
    throw new Error("Kunci Cloudinary belum diisi di .env.local");
  }
  cloudinary.config({ cloud_name: env.cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
  return { apiKey, apiSecret };
}

export const cloudinarySiap = () =>
  Boolean(env.cloudName && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);

export function folderPenuh(a: AturanUnggah) {
  const root = (process.env.CLOUDINARY_ROOT_FOLDER || "smpn-satap2").replace(/\/+$/, "");
  return `${root}/${a.folder}`;
}

/** Parameter bertanda tangan untuk unggah langsung dari browser ke Cloudinary. */
export function tandaTanganUnggah(a: AturanUnggah) {
  const { apiKey, apiSecret } = siapkan();
  const params: Record<string, string | number> = {
    timestamp: Math.round(Date.now() / 1000),
    folder: folderPenuh(a),
    allowed_formats: a.formats.join(","),
  };
  if (a.akses === "authenticated") params.type = "authenticated";
  const signature = cloudinary.utils.api_sign_request(params, apiSecret);
  return {
    url: `https://api.cloudinary.com/v1_1/${env.cloudName}/${a.endpoint}/upload`,
    fields: { ...Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])), api_key: apiKey, signature },
  };
}

export type InfoBerkas = {
  public_id: string;
  resource_type: "image" | "raw" | "video";
  type: string;
  format?: string;
  bytes: number;
  width?: number;
  height?: number;
  secure_url: string;
};

/** Ambil data berkas langsung dari Cloudinary (jangan percaya data dari browser). */
export async function infoBerkas(publicId: string, resourceType: string, type: string): Promise<InfoBerkas> {
  siapkan();
  return (await cloudinary.api.resource(publicId, { resource_type: resourceType, type })) as InfoBerkas;
}

export async function hapusDariCloudinary(publicId: string, resourceType: string, type: string) {
  siapkan();
  await cloudinary.uploader.destroy(publicId, { resource_type: resourceType, type, invalidate: true });
}

/** Tautan sementara untuk berkas privat (default berlaku 10 menit). */
export function tautanPrivat(publicId: string, resourceType: string, format: string | null, menit = 10) {
  siapkan();
  return cloudinary.utils.private_download_url(publicId, format ?? "", {
    resource_type: resourceType,
    type: "authenticated",
    expires_at: Math.round(Date.now() / 1000) + menit * 60,
    attachment: false,
  });
}
