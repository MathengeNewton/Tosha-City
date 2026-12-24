import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { kes, prettyDateTime, todayYmd } from '../../lib/format';
import { DateBar } from '../../components/DateBar';
import {
  Badge,
  Card,
  Divider,
  Empty,
  ErrorBox,
  Loading,
  MoneyHero,
  Row,
  Screen,
  SectionTitle,
} from '../../components/ui';
import { useTheme } from '../../theme/ThemeProvider';

function qty(value, unit) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  const text = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
  return unit ? `${text} ${unit}` : text;
}

function methodLabel(method) {
  if (method === 'MPESA') return 'M-Pesa';
  if (method === 'CASH') return 'Cash';
  if (method === 'CREDIT') return 'Credit';
  if (method === 'MIXED') return 'Mixed';
  return method || 'Sale';
}

function groupByProduct(sales) {
  const map = new Map();
  for (const sale of sales) {
    for (const item of sale.items ?? []) {
      const name = item.product?.name ?? 'Item';
      const unit = item.product?.unit ?? '';
      const key = `${item.productId ?? name}:${unit}`;
      const row = map.get(key) ?? { key, name, unit, quantity: 0, amount: 0 };
      row.quantity += Number(item.quantity) || 0;
      row.amount += Number(item.totalPrice) || 0;
      map.set(key, row);
    }
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount);
}

export default function SalesScreen() {
  const params = useLocalSearchParams();
  const paramDate = typeof params.date === 'string' ? params.date : null;
  const [date, setDate] = useState(paramDate ?? todayYmd());
  const [seenParam, setSeenParam] = useState(paramDate);
  if (paramDate !== seenParam) {
    setSeenParam(paramDate);
    if (paramDate) setDate(paramDate);
  }
  const { data, error, loading, refreshing, refresh, reload } = useApi(async () => {
    const [summary, sales] = await Promise.all([api.dailySummary(date), api.sales(date)]);
    return { summary, sales: Array.isArray(sales) ? sales : [] };
  }, [date]);

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DateBar date={date} onChange={setDate} />
      {loading ? <Loading /> : null}
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {data && !loading && !error ? <SalesBody summary={data.summary} sales={data.sales} /> : null}
    </Screen>
  );
}

function SalesBody({ summary, sales }) {
  const { colors } = useTheme();
  const { sales: totals, collected } = summary;
  const byProduct = groupByProduct(sales);
  const itemTotal = byProduct.reduce((sum, row) => sum + row.amount, 0);
  const saleTotal = sales.reduce((sum, sale) => sum + (Number(sale.totalAmount) || 0), 0);

  return (
    <>
      <MoneyHero
        label="Total sold"
        value={kes(totals.total)}
        sub={`${totals.count} ${totals.count === 1 ? 'sale' : 'sales'}`}
      />

      <SectionTitle>By item</SectionTitle>
      <Card>
        {byProduct.length === 0 ? (
          <Text style={{ color: colors.muted }}>No items sold on this day.</Text>
        ) : (
          byProduct.map((row) => (
            <Row
              key={row.key}
              label={row.name}
              sub={qty(row.quantity, row.unit)}
              value={kes(row.amount)}
            />
          ))
        )}
        <Divider />
        <Row label="Total" value={kes(itemTotal || totals.total)} bold />
      </Card>

      <SectionTitle>Each sale</SectionTitle>
      {sales.length === 0 ? <Empty>No sales recorded on this day.</Empty> : null}
      {sales.map((sale) => (
        <Card key={sale.id}>
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.saleNo, { color: colors.text }]}>{sale.saleNumber}</Text>
              <Text style={[styles.meta, { color: colors.muted }]}>
                {prettyDateTime(sale.soldAt)}
                {sale.customer?.name ? ` · ${sale.customer.name}` : ''}
              </Text>
            </View>
            <Badge
              label={sale.paymentStatus === 'PAID' ? methodLabel(sale.paymentMethod) : sale.paymentStatus}
              color={sale.paymentStatus === 'PAID' ? colors.success : colors.warning}
            />
          </View>
          <Divider />
          {(sale.items ?? []).map((item) => (
            <Row
              key={item.id}
              label={item.product?.name ?? 'Item'}
              sub={`${qty(item.quantity, item.product?.unit)} · ${kes(item.unitPrice)} / ${item.product?.unit ?? 'unit'}`}
              value={kes(item.totalPrice)}
            />
          ))}
          <Divider />
          <Row label="Sale total" value={kes(sale.totalAmount)} bold />
        </Card>
      ))}
      {sales.length > 0 ? (
        <Card>
          <Row label="All sales total" value={kes(saleTotal)} bold />
        </Card>
      ) : null}

      <SectionTitle>How it was paid</SectionTitle>
      <Card>
        <Row label="Paid in cash" value={kes(totals.cash)} />
        <Row label="Paid by M-Pesa" value={kes(totals.mpesa)} />
        <Row
          label="On credit (not yet paid)"
          value={kes(totals.credit)}
          valueColor={totals.credit > 0 ? colors.warning : undefined}
        />
      </Card>

      <SectionTitle>Money received</SectionTitle>
      <Card>
        <Row label="Cash" value={kes(collected.cash)} />
        <Row label="M-Pesa" value={kes(collected.mpesa)} />
        <Divider />
        <Row label="Total received" value={kes(collected.total)} bold />
        {collected.fromOldCredit > 0 ? (
          <Row label="Includes old credit paid back" value={kes(collected.fromOldCredit)} valueColor={colors.success} />
        ) : null}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  saleNo: { fontSize: 16, fontWeight: '700' },
  meta: { fontSize: 12, marginTop: 2 },
});
