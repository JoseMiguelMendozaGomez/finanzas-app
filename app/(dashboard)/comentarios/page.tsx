import type { Metadata } from "next";
import FeedbackForm from "@/components/feedback/FeedbackForm";

export const metadata: Metadata = { title: "Enviar comentario — Inverza" };

export default function FeedbackPage() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Enviar comentario</h1>
      <p className="mt-2 text-slate-600 dark:text-slate-400">
        ¿Algo no funciona, te confunde o se te ocurre una mejora? Inverza está en lanzamiento y cada comentario lo
        leemos. No incluyas contraseñas ni datos de tarjetas.
      </p>
      <FeedbackForm />
    </div>
  );
}
