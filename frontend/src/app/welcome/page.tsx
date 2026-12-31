"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSessionUser, markWelcomeSeen, type SessionUser } from "@/lib/session";

export default function WelcomePage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    const current = getSessionUser();
    if (!current) {
      router.replace("/login");
      return;
    }
    setUser(current);
  }, [router]);

  const handleStart = () => {
    markWelcomeSeen();
    router.push("/");
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f4f6fa] px-4">
      <div className="flex w-full max-w-xl flex-col items-center gap-6 rounded-[28px] bg-white px-8 py-12 text-center shadow-[0_24px_70px_rgba(15,23,42,0.06)] sm:flex-row sm:text-left">
        <div className="orb-gradient h-24 w-24 shrink-0 rounded-full" />

        <div className="space-y-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Hi, I am Farhance!
            </h1>
            <p className="text-sm text-slate-500">
              Siap bantu {user?.name ?? "kamu"} dengan memori terisolasi dan RAG.
            </p>
          </div>

          <button
            type="button"
            onClick={handleStart}
            className="brand-gradient inline-flex items-center justify-center rounded-xl px-6 py-2.5 text-sm font-medium text-white shadow-sm transition hover:opacity-95"
          >
            Start a chat
          </button>
        </div>
      </div>
    </div>
  );
}