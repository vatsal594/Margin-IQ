/* ---------------------------------------------------------------------- */
/* Client quote as a PDF file                                              */
/* Prices only - never cost, margin, the forex rate or the USD reference.  */
/* This module (and the PDF library) loads only when a quote is exported.  */
/* ---------------------------------------------------------------------- */

import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import { OPERATIONS } from "./pricing.js";
import { fmtDate, fmtMoney } from "./format.js";

const PAGE = { w: 210, h: 297, left: 16, right: 16, top: 18, bottom: 20 };
const WIDTH = PAGE.w - PAGE.left - PAGE.right;
const RIGHT = PAGE.w - PAGE.right;
const INK = [22, 32, 51];
const MUTED = [90, 106, 130];
const LINE = [214, 221, 231];
const PANEL = [244, 246, 249];
const BRAND = [36, 73, 216];

// Some locales format numbers with special spaces the PDF font lacks.
const plain = (s) => String(s ?? "").replace(/[\u00a0\u202f\u2009]/g, " ");

/**
 * Builds the quote. `fonts` holds the two typefaces as base64. Returns
 * { doc } or, when the text has characters the font can't draw (Chinese or
 * Hindi names, say), { unsupported } so the caller can print instead of
 * handing the client a quote with blanks in it.
 */
export function buildQuotePdf({ proposal, quoteRef, rows, currency, logo, terms, signature }, fonts) {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  doc.addFileToVFS("Archivo-Regular.ttf", fonts.regular);
  doc.addFont("Archivo-Regular.ttf", "Archivo", "normal");
  doc.addFileToVFS("Archivo-Bold.ttf", fonts.bold);
  doc.addFont("Archivo-Bold.ttf", "Archivo", "bold");

  const unit = plain(proposal.company);
  const client = plain(proposal.resellerName.trim()) || "-";
  const preparedBy = plain(proposal.preparedBy?.trim());
  const notes = plain(proposal.notes?.trim());
  const termsText = plain(terms?.trim());

  doc.setFont("Archivo", "normal");
  const { metadata } = doc.getFont();
  const everything = [unit, client, preparedBy, notes, termsText, ...rows.map((r) => r.tld)].join("");
  const unsupported = [...new Set(everything)].filter(
    (c) => !/\s/.test(c) && !metadata.characterToGlyph(c.codePointAt(0)),
  );
  if (unsupported.length) return { unsupported };

  const text = (value, x, y, { size = 9.5, bold = false, color = INK, align = "left" } = {}) => {
    doc.setFont("Archivo", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.text(value, x, y, { align });
  };

  /* ------------------------------- letterhead ------------------------------- */
  doc.setFillColor(...BRAND);
  doc.rect(0, 0, PAGE.w, 2.5, "F");

  let y = PAGE.top;
  if (logo) {
    const { width, height } = doc.getImageProperties(logo);
    const scale = Math.min(58 / width, 17 / height);
    doc.addImage(logo, "PNG", PAGE.left, y - 3, width * scale, height * scale, undefined, "FAST");
    y += Math.max(height * scale, 10) + 3;
    text(`${unit}, domain pricing proposal`, PAGE.left, y, { size: 10, color: MUTED });
  } else {
    text(unit, PAGE.left, y + 4, { size: 20, bold: true });
    y += 11;
    text("Domain pricing proposal", PAGE.left, y, { size: 10, color: MUTED });
  }
  text("Quote", RIGHT, PAGE.top, { size: 8.5, color: MUTED, align: "right" });
  text(quoteRef, RIGHT, PAGE.top + 5, { size: 10.5, bold: true, align: "right" });
  text(fmtDate(new Date().toISOString()), RIGHT, PAGE.top + 10, { color: MUTED, align: "right" });

  /* --------------------------------- details -------------------------------- */
  y += 8;
  const columns = [
    ["Prepared for", client, 64],
    ["Currency", `${proposal.currency} (${currency.symbol.trim()})`, 34],
    ["Valid from", fmtDate(proposal.startDate), 38],
    ["Valid until", fmtDate(proposal.endDate), 38],
  ];
  doc.setFont("Archivo", "bold");
  doc.setFontSize(10.5);
  const clientLines = doc.splitTextToSize(client, 60);
  const detailsHeight = 15 + (clientLines.length - 1) * 4.6;
  doc.setFillColor(...PANEL);
  doc.roundedRect(PAGE.left, y, WIDTH, detailsHeight, 2, 2, "F");
  let x = PAGE.left + 5;
  for (const [label, value, width] of columns) {
    text(label, x, y + 5.5, { size: 8.5, color: MUTED });
    text(label === "Prepared for" ? clientLines : value, x, y + 10.8, { size: 10.5, bold: true });
    x += width;
  }
  y += detailsHeight + 7;

  /* --------------------------------- prices --------------------------------- */
  autoTable(doc, {
    startY: y,
    margin: { left: PAGE.left, right: PAGE.right, top: PAGE.top, bottom: PAGE.bottom },
    head: [["TLD", ...OPERATIONS]],
    body: rows.map((r) => [
      r.tld,
      ...OPERATIONS.map((op) => (r[op] !== "" ? plain(fmtMoney(r[op], currency.symbol)) : "-")),
    ]),
    theme: "plain",
    rowPageBreak: "avoid",
    styles: {
      font: "Archivo",
      fontSize: 9.5,
      textColor: INK,
      cellPadding: { top: 2.6, bottom: 2.6, left: 4, right: 4 },
      valign: "middle",
    },
    headStyles: { fontStyle: "bold", fillColor: INK, textColor: 255, fontSize: 9 },
    bodyStyles: { lineColor: LINE, lineWidth: { bottom: 0.2 } },
    columnStyles: {
      0: { fontStyle: "bold", cellWidth: 42 },
      1: { halign: "right" },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
    },
    didParseCell: ({ section, column, cell }) => {
      if (section === "head" && column.index > 0) cell.styles.halign = "right";
      if (section === "body" && cell.raw === "-") cell.styles.textColor = MUTED;
    },
  });
  y = doc.lastAutoTable.finalY + 6;
  const by = preparedBy && !signature ? ` Prepared by ${preparedBy}.` : "";
  text(`Prices are per domain, in ${proposal.currency}.${by}`, PAGE.left, y, {
    size: 8.5,
    color: MUTED,
  });
  y += 9;

  /* ------------------------------ notes and terms --------------------------- */
  const pageEnd = PAGE.h - PAGE.bottom;
  const room = (needed) => {
    if (y + needed <= pageEnd) return;
    doc.addPage();
    y = PAGE.top;
  };
  const section = (title, body) => {
    if (!body) return;
    doc.setFont("Archivo", "normal");
    doc.setFontSize(9.5);
    const lines = doc.splitTextToSize(body, WIDTH);
    room(6 + Math.min(lines.length, 3) * 4.8);
    text(title, PAGE.left, y, { size: 10.5, bold: true });
    y += 5.5;
    for (const line of lines) {
      room(4.8);
      text(line, PAGE.left, y, { color: MUTED });
      y += 4.8;
    }
    y += 5;
  };
  section("Notes", notes);
  section("Terms", termsText);

  /* -------------------------------- signatures ------------------------------ */
  if (signature) {
    const half = (WIDTH - 12) / 2;
    const headings = [`For ${unit}`, client === "-" ? "Accepted by" : `Accepted by ${client}`];
    // Measured in the style they're drawn in, so long names wrap.
    doc.setFont("Archivo", "bold");
    doc.setFontSize(10.5);
    const [ours, theirs] = headings.map((h) => doc.splitTextToSize(h, half));
    const extra = (Math.max(ours.length, theirs.length) - 1) * 4.6;
    room(44 + extra);
    y += 3;
    const party = (left, heading, name) => {
      text(heading, left, y, { size: 10.5, bold: true });
      [
        ["Signature", "", 14 + extra],
        ["Name", name, 23 + extra],
        ["Date", "", 32 + extra],
      ].forEach(([label, value, dy]) => {
        text(label, left, y + dy, { size: 8.5, color: MUTED });
        if (value) text(value, left + 20, y + dy);
        doc.setDrawColor(...MUTED);
        doc.setLineWidth(0.2);
        doc.line(left + 19, y + dy + 1.4, left + half, y + dy + 1.4);
      });
    };
    party(PAGE.left, ours, preparedBy);
    party(PAGE.left + half + 12, theirs, "");
  }

  /* ---------------------------------- footer -------------------------------- */
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.2);
    doc.line(PAGE.left, PAGE.h - 13, RIGHT, PAGE.h - 13);
    text("Confidential. Not for redistribution.", PAGE.left, PAGE.h - 8.5, { size: 8, color: MUTED });
    text(`${quoteRef}   Page ${i} of ${pages}`, RIGHT, PAGE.h - 8.5, {
      size: 8,
      color: MUTED,
      align: "right",
    });
  }
  doc.setProperties({ title: `${unit} pricing for ${client}`, author: unit });
  return { doc };
}
