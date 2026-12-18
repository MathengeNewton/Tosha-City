/**
 * Sum money actually received on sales, by till (cash) vs M-Pesa.
 * Prefers payment rows (handles split payments). Falls back to sale.paymentMethod
 * when payments were not loaded and the sale is fully paid.
 */
export function sumReceivedByMethod(sales = []) {
  let cash = 0;
  let mpesa = 0;
  let other = 0;
  let creditOutstanding = 0;

  for (const sale of sales) {
    const total = parseFloat(sale.totalAmount || 0);
    const payments = sale.payments || [];
    let paid = 0;

    if (payments.length > 0) {
      for (const payment of payments) {
        const amount = parseFloat(payment.amount || 0);
        paid += amount;
        if (payment.method === 'CASH') cash += amount;
        else if (payment.method === 'MPESA') mpesa += amount;
        else other += amount;
      }
    } else if (sale.paymentStatus === 'PAID') {
      paid = total;
      if (sale.paymentMethod === 'MPESA') mpesa += total;
      else if (sale.paymentMethod === 'CASH') cash += total;
      else if (sale.paymentMethod && sale.paymentMethod !== 'CREDIT') other += total;
    }

    creditOutstanding += Math.max(0, total - paid);
  }

  const round2 = (n) => Math.round(n * 100) / 100;
  return {
    cash: round2(cash),
    mpesa: round2(mpesa),
    other: round2(other),
    creditOutstanding: round2(creditOutstanding),
    total: round2(cash + mpesa + other),
  };
}
