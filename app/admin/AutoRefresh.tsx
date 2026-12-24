"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Recarga los datos del panel cada 30 s mientras la pestaña está visible. */
export default function AutoRefresh() {
  const router = useRouter();
  const [at, setAt] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") {
        router.refresh();
        setAt(new Date());
      }
    }, 30_000);
    return () => clearInterval(id);
  }, [router]);
  return (
    <span className="text-xs text-slate-500">
      Se actualiza cada 30 s · última: {at.toLocaleTimeString("es-PA")}
    </span>
  );
}
