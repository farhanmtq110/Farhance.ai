"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";
import { APP_NAME, authApiRequest, setAuthSession } from "@/lib/session";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("Farhan");
  const [email, setEmail] = useState("farhan@farhance.ai");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("Masukkan email dan password terlebih dahulu.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const endpoint =
        mode === "register" ? "/auth/register" : "/auth/login";
      const payload: Record<string, string> =
        mode === "register"
          ? { name: name.trim() || "Farhan", email: email.trim(), password }
          : { email: email.trim(), password };

      const res = await authApiRequest(endpoint, payload);
      setAuthSession(res.access_token, res.user);
      router.push("/welcome");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Autentikasi gagal");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f6f7fb] px-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-8 shadow-[0_20px_60px_rgba(15,23,42,0.06)]">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="brand-gradient flex h-10 w-10 items-center justify-center rounded-2xl text-white">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-slate-900">{APP_NAME}</h1>
              <p className="text-xs text-slate-500">
                {mode === "login"
                  ? "Masuk ke ruang kerja pribadi"
                  : "Buat akun baru di ruang kerja"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setMode((prev) => (prev === "login" ? "register" : "login"));
              setError("");
            }}
            className="text-xs font-medium text-[#4f6ef7] hover:underline"
          >
            {mode === "login" ? "Daftar" : "Masuk"}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "register" && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">
                Nama
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#4f6ef7] focus:bg-white"
                placeholder="Nama panggilan"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#4f6ef7] focus:bg-white"
              placeholder="nama@domain.com"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-[#4f6ef7] focus:bg-white"
              placeholder="Minimal 6 karakter"
            />
          </div>

          {error && <p className="text-xs text-amber-600">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="brand-gradient flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
          >
            <span>
              {loading
                ? "Memproses..."
                : mode === "login"
                ? "Masuk"
                : "Daftar & Lanjutkan"}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}