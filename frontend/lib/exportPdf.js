import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

function cellText(value) {
  if (value == null) return "";
  return String(value);
}

function safeFilename(name) {
  return String(name || "stock-check")
    .replace(/[^\w.\-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

/**
 * Build and download a stock check PDF file (no print dialog).
 * @returns {boolean}
 */
export function exportStockCheckPdf({
  title,
  subtitle,
  productHeaders,
  productRows,
  summaryRows,
  filename,
}) {
  if (typeof window === "undefined") return false;

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 10;
  let y = 12;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(cellText(title), margin, y);
  y += 6;

  if (subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(70);
    doc.text(cellText(subtitle), margin, y);
    doc.setTextColor(0);
    y += 6;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Stock check", margin, y);
  y += 2;

  autoTable(doc, {
    startY: y,
    head: [productHeaders.map(cellText)],
    body: productRows.map((row) => row.map(cellText)),
    styles: {
      fontSize: 7,
      cellPadding: 1.2,
      overflow: "linebreak",
      valign: "top",
    },
    headStyles: {
      fillColor: [243, 244, 246],
      textColor: [17, 17, 17],
      fontStyle: "bold",
    },
    margin: { left: margin, right: margin },
    tableWidth: pageWidth - margin * 2,
  });

  y = (doc.lastAutoTable?.finalY || y) + 8;
  if (y > doc.internal.pageSize.getHeight() - 40) {
    doc.addPage();
    y = 12;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(0);
  doc.text("Summary", margin, y);
  y += 2;

  autoTable(doc, {
    startY: y,
    body: summaryRows.map(([label, value]) => [cellText(label), cellText(value)]),
    columnStyles: {
      0: { cellWidth: 70, fontStyle: "bold", fillColor: [249, 250, 251] },
      1: { cellWidth: "auto" },
    },
    styles: {
      fontSize: 9,
      cellPadding: 2,
      overflow: "linebreak",
      valign: "top",
    },
    theme: "grid",
    margin: { left: margin, right: margin },
    tableWidth: Math.min(180, pageWidth - margin * 2),
  });

  const dayMatch = String(title || "").match(/\d{4}-\d{2}-\d{2}/);
  const outName = `${safeFilename(filename || (dayMatch ? `stock-check-${dayMatch[0]}` : "stock-check"))}.pdf`;
  doc.save(outName);
  return true;
}
