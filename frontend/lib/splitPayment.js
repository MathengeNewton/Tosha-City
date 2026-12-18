const TOLERANCE = 0.01;

export function emptyLine() {
  return { method: 'CASH', amount: '', mpesaReference: '' };
}

/** Remaining balance on a sale after existing payment rows. */
export function amountDue(sale) {
  const total = Number(sale?.totalAmount) || 0;
  const paid = (sale?.payments || []).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  return Math.max(0, Math.round((total - paid) * 100) / 100);
}

export function defaultLinesForTotal(total) {
  const due = Math.round((Number(total) || 0) * 100) / 100;
  return [{ method: 'CASH', amount: due ? String(due) : '', mpesaReference: '' }];
}

export function sumLines(lines) {
  return (lines || []).reduce((sum, line) => sum + (parseFloat(line.amount) || 0), 0);
}

/**
 * @param {object[]} lines
 * @param {number} amountDueTotal - remaining to collect
 * @param {{ allowPartial?: boolean }} [opts] - credit sales may take less than full remaining
 */
export function validateLines(lines, amountDueTotal, opts = {}) {
  const total = Number(amountDueTotal) || 0;
  const sum = sumLines(lines);
  const allowPartial = !!opts.allowPartial;

  if (sum <= 0) {
    return { ok: false, message: 'Enter a payment amount' };
  }
  if (sum > total + TOLERANCE) {
    return { ok: false, message: `Cannot exceed amount due (KES ${total.toFixed(2)})` };
  }
  if (!allowPartial && Math.abs(sum - total) > TOLERANCE) {
    return {
      ok: false,
      message: `Lines must sum to KES ${total.toFixed(2)} (currently ${sum.toFixed(2)})`,
    };
  }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const amt = parseFloat(line.amount);
    if (!amt || amt <= 0) {
      return { ok: false, message: `Line ${i + 1}: enter a valid amount` };
    }
    if (line.method === 'MPESA' && !String(line.mpesaReference || '').trim()) {
      return { ok: false, message: `Line ${i + 1}: M-Pesa reference required` };
    }
  }
  return { ok: true };
}

export function buildSplitPayload(saleId, lines) {
  return {
    saleId,
    lines: lines.map((l) => ({
      method: l.method,
      amount: parseFloat(l.amount),
      mpesaReference: l.method === 'MPESA' ? String(l.mpesaReference).trim() : undefined,
    })),
  };
}
