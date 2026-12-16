"use client";

import { useActionState, useState } from "react";
import { masuk } from "./actions";

export function FormLogin({ lanjut }: { lanjut?: string }) {
  const [hasil, aksi, proses] = useActionState(masuk, null);
  const [lihat, setLihat] = useState(false);

  return (
    <form action={aksi} className="space-y-4">
      {lanjut ? <input type="hidden" name="lanjut" value={lanjut} /> : null}
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">Email</span>
        <input
          name="email"
          type="email"
          autoComplete="username"
          required
          className="w-full rounded-xl border border-line bg-white px-4 py-3 outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-500/15"
          placeholder="nama@email.com"
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">Password</span>
        <div className="relative">
          <input
            name="password"
            type={lihat ? "text" : "password"}
            autoComplete="current-password"
            required
            className="w-full rounded-xl border border-line bg-white px-4 py-3 pr-20 outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-500/15"
          />
          <button
            type="button"
            onClick={() => setLihat((v) => !v)}
            className="absolute inset-y-0 right-2 my-auto h-8 rounded-lg px-3 text-xs font-semibold text-muted hover:bg-paper"
          >
            {lihat ? "Sembunyi" : "Lihat"}
          </button>
        </div>
      </label>

      {hasil && !hasil.ok ? (
        <p role="alert" className="rounded-xl bg-alert/10 px-4 py-3 text-sm font-medium text-alert">
          {hasil.pesan}
        </p>
      ) : null}

      <button
        disabled={proses}
        className="w-full rounded-xl bg-brand-800 px-4 py-3 font-bold text-white transition hover:bg-brand-700 disabled:opacity-60"
      >
        {proses ? "Memeriksa…" : "Masuk"}
      </button>
      <p className="text-center text-xs text-muted">
        Lupa password? Hubungi admin/operator sekolah untuk direset.
      </p>
    </form>
  );
}
