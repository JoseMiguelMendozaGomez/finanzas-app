// Correos SINTÉTICOS (inventados): nunca pegar correos reales aquí.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBankEmail, gmailForwardingCode, senderAddress } from "../lib/capture/email-parser";
import { htmlToText } from "../lib/capture/html-text";

const NOW = new Date("2026-12-29T03:00:00Z"); // 28 dic, 10 p. m. en Panamá
const HEADER = "Mon, 28 Dec 2026 20:43:10 -0500";

test("1) aviso en español, texto plano, con saldo disponible que NO es el monto", () => {
  const r = parseBankEmail(
    {
      from: "Alertas Banco Ficticio <alertas@banco-ficticio.example>",
      subject: "Notificación de compra",
      text:
        "Estimado cliente:\nSaldo disponible: B/. 1,200.00\nSe realizó una compra con su tarjeta terminada en 1234 en SUPER 99 VIA ESPANA por B/. 45.30 el 28/12/2026 a las 15:42.\nGracias por preferirnos.",
      date: HEADER,
    },
    NOW
  );
  assert.ok(r);
  assert.equal(r.amountCents, 4530);
  assert.equal(r.currency, "PAB");
  assert.equal(r.merchant, "SUPER 99 VIA ESPANA");
  assert.equal(r.cardLast4, "1234");
  assert.equal(r.occurredAt.toISOString(), "2026-12-28T20:42:00.000Z", "15:42 en Panamá = 20:42 UTC");
  assert.equal(r.source, "email");
});

test("2) HTML con tabla, estilos, script, entidades y ****", () => {
  const html = `<html><head><style>td{color:red}</style><title>Aviso</title></head><body>
    <script>var x = "$999.99 compra";</script>
    <table><tr><td>Tipo:</td><td>Consumo&nbsp;aprobado</td></tr>
    <tr><td>Comercio:</td><td>FARMACIAS ARROCHA &amp; CIA</td></tr>
    <tr><td>Monto:</td><td>$12.50</td></tr>
    <tr><td>Tarjeta:</td><td>****5678</td></tr>
    <tr><td>Fecha:</td><td>2026-12-28 09:15</td></tr></table>
    <p>L&iacute;mite disponible: $3,000.00</p><!-- $1.00 --></body></html>`;
  const r = parseBankEmail({ from: "x@banco.example", subject: "Alerta", text: html }, NOW);
  assert.ok(r);
  assert.equal(r.amountCents, 1250, "ni el script ni el comentario ni el límite");
  assert.equal(r.merchant, "FARMACIAS ARROCHA & CIA");
  assert.equal(r.cardLast4, "5678");
  assert.equal(r.currency, "USD");
  assert.equal(r.occurredAt.toISOString(), "2026-12-28T14:15:00.000Z");
});

test("3) aviso en inglés con fecha en palabras y AM/PM", () => {
  const r = parseBankEmail(
    {
      from: "alerts@card.example",
      subject: "Purchase alert",
      text: "Your card ending in 9876 was charged USD 8.99 at NETFLIX.COM on Dec 28, 2026 at 7:05 PM. Available balance: USD 500.00",
    },
    NOW
  );
  assert.ok(r);
  assert.equal(r.amountCents, 899);
  assert.equal(r.merchant, "NETFLIX.COM");
  assert.equal(r.cardLast4, "9876");
  assert.equal(r.occurredAt.toISOString(), "2026-12-29T00:05:00.000Z");
});

test("4) promoción sin palabras de transacción → null", () => {
  assert.equal(
    parseBankEmail({ from: "promo@banco.example", subject: "¡Aprovecha 20% de descuento!", text: "Solo hoy, hasta $50.00 de regalo en tu compra navideña" }, NOW),
    null
  );
  assert.equal(parseBankEmail({ from: "a@b.example", subject: "Boletín", text: "Novedades del mes. Visítanos." }, NOW), null);
});

test("5) palabra de transacción pero sin monto → null (no se guarda nada)", () => {
  assert.equal(parseBankEmail({ from: "a@b.example", subject: "Pago procesado", text: "Su pago fue procesado con éxito. Saldo disponible: $20.00" }, NOW), null);
});

test("6) reenviado, CRLF, sufijo de terminal, coma decimal y año de 2 dígitos", () => {
  const r = parseBankEmail(
    {
      from: "usuario@gmail.example",
      subject: "Fwd: CONSUMO APROBADO",
      text:
        "---------- Forwarded message ---------\r\nFrom: Banco <no-reply@banco.example>\r\n\r\nCONSUMO APROBADO\r\n\r\nEstablecimiento: UBER *TRIP\r\nImporte: 4,50 USD\r\nTarjeta: xxxx-xxxx-xxxx-4321\r\nFecha: 28-12-26 23:59:59\r\n",
      date: HEADER,
    },
    new Date("2026-12-29T06:00:00Z")
  );
  assert.ok(r);
  assert.equal(r.amountCents, 450);
  assert.equal(r.merchant, "UBER *TRIP");
  assert.equal(r.cardLast4, "4321");
  assert.equal(r.occurredAt.toISOString(), "2026-12-29T04:59:59.000Z");
});

test("7) fechas raras: inexistente, muy vieja o sin hora → header o ahora", () => {
  const base = { from: "a@b.example", subject: "Compra", text: "" };
  const r1 = parseBankEmail({ ...base, text: "Compra por $3.00 en KIOSKO el 31/02/2026", date: HEADER }, NOW);
  assert.equal(r1?.occurredAt.toISOString(), new Date(HEADER).toISOString(), "31 de febrero → header");
  const r2 = parseBankEmail({ ...base, text: "Compra por $3.00 en KIOSKO el 01/01/2020", date: "no es fecha" }, NOW);
  assert.equal(r2?.occurredAt, NOW, "vieja y header inválido → ahora");
  const r3 = parseBankEmail({ ...base, text: "Compra por $3.00 en KIOSKO el 28 de diciembre de 2026", date: HEADER }, NOW);
  assert.equal(r3?.occurredAt.toISOString(), new Date(HEADER).toISOString(), "solo fecha del mismo día → hora del header");
  assert.equal(r3?.merchant, "KIOSKO");
});

test("8) débito con monto etiquetado después de un saldo", () => {
  const r = parseBankEmail(
    { from: "a@b.example", subject: "Débito a tu cuenta", text: "Disponible: $10.00\nMonto: $1,234.56\nComercio: TIENDA EL MACHETAZO\n" },
    NOW
  );
  assert.equal(r?.amountCents, 123456);
  assert.equal(r?.merchant, "TIENDA EL MACHETAZO");
});

test("montos fuera de rango no cuentan", () => {
  assert.equal(parseBankEmail({ from: "a@b.example", subject: "Compra", text: "Compra por $250,000.00 en AUTOS" }, NOW), null);
  assert.equal(parseBankEmail({ from: "a@b.example", subject: "Compra", text: "Compra por $0.00 en AUTOS" }, NOW), null);
});

test("html→texto", () => {
  assert.equal(htmlToText("<p>Hola&nbsp;<b>mundo</b></p><p>&#36;5</p>"), "Hola mundo\n$5");
});

test("código de confirmación de Gmail: solo del remitente de Google", () => {
  const subject = "(#123456789) Gmail Forwarding Confirmation - Receive Mail from yo@gmail.example";
  assert.equal(gmailForwardingCode({ from: "Gmail Team <forwarding-noreply@google.com>", subject, text: "" }), "123456789");
  assert.equal(
    gmailForwardingCode({ from: "forwarding-noreply@google.com", subject: "Confirmación de reenvío", text: "Código de confirmación: 987654321" }),
    "987654321"
  );
  assert.equal(gmailForwardingCode({ from: "otro@ejemplo.example", subject, text: "" }), null);
  assert.equal(senderAddress("Nombre <A@B.Example>"), "a@b.example");
});
