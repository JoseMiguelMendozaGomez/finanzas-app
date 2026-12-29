"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { syncCheckoutAction } from "@/features/billing/actions";

type PaddleEvent = { name?: string; data?: { transaction_id?: string } };
type PaddleJs = {
  Environment: { set: (env: string) => void };
  Initialize: (opts: { token: string; eventCallback?: (e: PaddleEvent) => void }) => void;
  Checkout: { open: (opts: unknown) => void; close: () => void };
};
declare global {
  interface Window {
    Paddle?: PaddleJs;
  }
}

const SCRIPT_SRC = "https://cdn.paddle.com/paddle/v2/paddle.js";

function loadPaddle(): Promise<PaddleJs> {
  if (window.Paddle) return Promise.resolve(window.Paddle);
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
    const script = existing ?? document.createElement("script");
    script.addEventListener("load", () => (window.Paddle ? resolve(window.Paddle) : reject(new Error("paddle"))));
    script.addEventListener("error", () => reject(new Error("paddle")));
    if (!existing) {
      script.src = SCRIPT_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

/**
 * Abre la ventana de pago de Paddle encima de Inverza. La tarjeta la escribe el usuario en
 * Paddle (nunca pasa por nuestro servidor). Al terminar, el servidor confirma con Paddle.
 */
export default function PaddleCheckoutButton({
  token,
  priceId,
  env,
  email,
  userId,
  label,
}: {
  token: string;
  priceId: string;
  env: "sandbox" | "production";
  email: string;
  userId: string;
  label: string;
}) {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const [status, setStatus] = useState<"idle" | "loading" | "syncing">("idle");
  const [error, setError] = useState<string | null>(null);
  const ready = useRef(false);

  useEffect(() => {
    // Carga Paddle en cuanto se ve la pantalla, para que el botón abra al instante.
    loadPaddle().catch(() => {});
  }, []);

  async function onCompleted(transactionId: string | undefined) {
    setStatus("syncing");
    // El webhook puede tardar unos segundos: preguntamos a Paddle un par de veces.
    for (let i = 0; i < 5; i++) {
      if (transactionId) {
        const r = await syncCheckoutAction(transactionId);
        if (r.ok) {
          window.Paddle?.Checkout.close();
          // La acción ya invalidó la caché (revalidatePath): basta con navegar, sin refresh extra.
          router.replace("/dashboard?bienvenida=1");
          return;
        }
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    window.Paddle?.Checkout.close();
    setStatus("idle");
    setError("Tu pago quedó registrado, pero tardó en confirmarse. Recarga la página en un minuto.");
  }

  async function open() {
    setError(null);
    setStatus("loading");
    try {
      const paddle = await loadPaddle();
      if (!ready.current) {
        if (env === "sandbox") paddle.Environment.set("sandbox");
        paddle.Initialize({
          token,
          eventCallback: (e) => {
            if (e.name === "checkout.completed") void onCompleted(e.data?.transaction_id);
          },
        });
        ready.current = true;
      }
      paddle.Checkout.open({
        items: [{ priceId, quantity: 1 }],
        customer: { email },
        customData: { userId },
        settings: {
          displayMode: "overlay",
          locale: "es",
          theme: resolvedTheme === "dark" ? "dark" : "light",
          allowLogout: false,
          showAddDiscounts: false,
        },
      });
      setStatus("idle");
    } catch {
      setStatus("idle");
      setError("No se pudo abrir el pago. Revisa tu conexión e intenta de nuevo.");
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        data-checkout
        onClick={open}
        disabled={status !== "idle"}
        className="w-full py-3.5 px-6 rounded-xl bg-accent-500 hover:bg-accent-600 text-white font-bold text-base shadow-lg shadow-accent-500/25 transition-colors disabled:opacity-60"
      >
        {status === "loading" ? "Abriendo…" : status === "syncing" ? "Activando tu cuenta…" : label}
      </button>
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400 text-center" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
