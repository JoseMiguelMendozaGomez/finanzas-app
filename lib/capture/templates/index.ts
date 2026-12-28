// Plantillas por banco para el lector de correos (email-parser.ts).
//
// Para añadir un banco: crea un archivo en esta carpeta (p. ej. "banco-x.ts") que exporte una
// BankTemplate y súmala a BANK_TEMPLATES. `match` decide si el correo es de ese banco (por remitente
// o asunto); `parse` saca los campos que sepa (los que no, los completa el lector genérico).
// Prueba cada plantilla con correos SINTÉTICOS en tests/capture-email.test.mts: nunca pegues
// correos reales (tienen datos personales).

export interface TemplateInput {
  from: string;
  subject: string;
  /** Texto del correo ya sin HTML. */
  text: string;
}

export interface TemplateFields {
  amount?: string;
  merchant?: string;
  card?: string;
  /** Fecha/hora tal como viene en el correo. */
  date?: string;
}

export interface BankTemplate {
  id: string;
  match(input: TemplateInput): boolean;
  parse(input: TemplateInput): TemplateFields | null;
}

export const BANK_TEMPLATES: BankTemplate[] = [];
