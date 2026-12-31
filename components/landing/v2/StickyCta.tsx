"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FREE_TRIAL_DAYS } from "@/lib/billing/plan";

/** Barra fija abajo en el celular: aparece cuando la portada ya no se ve. */
export default function StickyCta() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const hero = document.querySelector("[data-hero]");
    if (!hero) return;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting), { threshold: 0 });
    io.observe(hero);
    return () => io.disconnect();
  }, []);

  return (
    <div
      data-sticky-cta
      aria-hidden={!show}
      className={`sm:hidden fixed inset-x-0 bottom-0 z-40 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-700 transition-transform duration-300 ${
        show ? "translate-y-0" : "translate-y-full"
      }`}
    >
      <Link
        href="/registro"
        tabIndex={show ? 0 : -1}
        data-cta="sticky"
        className="flex w-full items-center justify-center rounded-xl bg-accent-400 py-3.5 text-base font-bold text-slate-950 shadow-lg shadow-accent-500/25 active:bg-accent-300"
      >
        Empezar gratis · {FREE_TRIAL_DAYS} días sin tarjeta
      </Link>
    </div>
  );
}
