"use client";

import { useState, type ChangeEvent } from "react";

type FieldValues = Record<string, string>;

/**
 * Campos de formulario controlados por React en vez de por el DOM.
 *
 * React 19 vacía por completo los <form action={fn}> no controlados apenas
 * termina cualquier envío (éxito o error) — no solo el campo que falló la
 * validación. Al mantener el valor en estado de React, el campo no depende
 * de lo que el navegador haga con el DOM tras el envío.
 */
export function useFormFields<T extends FieldValues>(initial: T) {
  const [values, setValues] = useState<T>(initial);

  function handleChange(
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
  }

  return [values, handleChange, setValues] as const;
}
