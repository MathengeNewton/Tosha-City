function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function tableHtml(headers, rows, { compact = false } = {}) {
  const head = headers.map((h) => `<th>${esc(h)}</th>`).join("");
  const body = rows.length
    ? rows
        .map(
          (row) =>
            `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join("")}</tr>`
        )
        .join("")
    : `<tr><td colspan="${headers.length}">No records</td></tr>`;
  return `<table class="${compact ? "compact" : ""}"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function buildDocument({ title, subtitle, sections, landscape = false }) {
  const sectionsHtml = sections
    .map((section) => {
      if (section.type === "kv") {
        const rows = section.rows
          .map(
            ([label, value]) =>
              `<tr><th>${esc(label)}</th><td>${esc(value)}</td></tr>`
          )
          .join("");
        return `<section>
          <h2>${esc(section.title)}</h2>
          <table class="kv"><tbody>${rows}</tbody></table>
        </section>`;
      }
      return `<section>
        <h2>${esc(section.title)}</h2>
        ${tableHtml(section.headers, section.rows, { compact: section.compact })}
      </section>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(title)}</title>
  <style>
    @page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 10mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: #111;
      font: 11px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    h1 { font-size: 16px; margin: 0 0 4px; }
    .subtitle { color: #444; margin: 0 0 14px; }
    h2 {
      font-size: 12px;
      margin: 14px 0 6px;
      padding-bottom: 3px;
      border-bottom: 1px solid #ddd;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 4px;
    }
    th, td {
      border: 1px solid #ddd;
      padding: 5px 6px;
      text-align: left;
      vertical-align: top;
    }
    table.compact th, table.compact td {
      padding: 3px 4px;
      font-size: 9px;
    }
    thead th { background: #f3f4f6; font-weight: 600; }
    table.kv th {
      width: 42%;
      background: #f9fafb;
      font-weight: 600;
    }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <h1>${esc(title)}</h1>
  ${subtitle ? `<p class="subtitle">${esc(subtitle)}</p>` : ""}
  ${sectionsHtml}
  <script>
    window.onload = function () {
      setTimeout(function () { window.print(); }, 80);
      window.onafterprint = function () {
        var frame = window.frameElement;
        if (frame && frame.parentNode) frame.parentNode.removeChild(frame);
      };
    };
  </script>
</body>
</html>`;
}

/**
 * Open a print dialog for the given HTML so the user can Save as PDF.
 * @param {string} html
 * @returns {boolean} false if the print frame could not be opened
 */
export function printHtmlAsPdf(html) {
  if (typeof document === "undefined") return false;
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText =
    "position:fixed;left:-10000px;top:0;width:1123px;height:794px;border:0;";
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return false;
  }
  doc.open();
  doc.write(html);
  doc.close();
  return true;
}

/**
 * Export a stock check (short/excess) report as PDF via print / Save as PDF.
 */
export function exportStockCheckPdf({
  title,
  subtitle,
  productHeaders,
  productRows,
  summaryRows,
}) {
  const html = buildDocument({
    title,
    subtitle,
    landscape: true,
    sections: [
      {
        title: "Stock check",
        headers: productHeaders,
        rows: productRows,
        compact: true,
      },
      {
        type: "kv",
        title: "Summary",
        rows: summaryRows,
      },
    ],
  });
  return printHtmlAsPdf(html);
}
