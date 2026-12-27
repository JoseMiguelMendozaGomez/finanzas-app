"use client";

import { useEffect } from "react";
import { clearPrivatePageCache } from "@/lib/offline/page-cache";

/** En la portada y el login: borra del teléfono las páginas guardadas de la sesión anterior. */
export default function ClearPrivateCache() {
  useEffect(() => {
    clearPrivatePageCache().catch(() => {});
  }, []);
  return null;
}
