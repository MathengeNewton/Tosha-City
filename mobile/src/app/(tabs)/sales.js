import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { kes, prettyDateTime, titleCase, todayYmd } from '../../lib/format';
import { DateBar } from '../../components/DateBar';
import {
  Badge,
  Card,
  colors,
  Divider,
  Empty,
  ErrorBox,
  Loading,
  Row,
  Screen,
  SectionTitle,
  Segmented,
} from '../../components/ui';

const STATUS_COLOR = {
  PAID: colors.green,
  PARTIAL: colors.amber,
  PENDING: colors.red,
};

export default function SalesScreen() {
  const [date, setDate] = useState(todayYmd());
  const [view, setView] = useState('PRODUCTS');
  const { data, error, loading, refreshing, refresh, reload } = useApi(
    () =>
      Promise.all([api.sales({ date }), api.soldByProduct({ date })]).then(([sales, sold]) => ({
        sales,
        sold,
      })),
    [date],
  );

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DateBar date={date} onChange={setDate} />

      {loading && !data ? <Loading /> : null}
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}

      {data ? (
        <>
          <Card style={styles.hero}>
            <Text style={styles.heroLabel}>Sales total</Text>
            <Text style={styles.heroValue}>{kes(data.sales.total)}</Text>
            <Text style={styles.heroSub}>
              {data.sales.count} {data.sales.count === 1 ? 'sale' : 'sales'} ·{' '}
              {data.sold.summary.productCount} products
            </Text>
          </Card>

          <Segmented
            options={[
              { value: 'PRODUCTS', label: 'By product' },
              { value: 'SALES', label: 'Receipts' },
            ]}
            value={view}
            onChange={setView}
          />

          {view === 'PRODUCTS' ? <ProductsBlock sold={data.sold} /> : <SalesBlock sales={data.sales} />}
        </>
      ) : null}
    </Screen>
  );
}

function ProductsBlock({ sold }) {
  if (!sold.products.length) return <Empty>No products sold this day.</Empty>;
  return (
    <>
      <SectionTitle>Sold by product ({sold.products.length})</SectionTitle>
      {sold.products.map((p) => (
        <Card key={p.productId ?? p.product}>
          <View style={styles.rowHead}>
            <Text style={styles.name}>{p.product}</Text>
            <Text style={styles.amount}>{kes(p.amount)}</Text>
          </View>
          <Text style={styles.meta}>
            {p.qty}
            {p.unit ? ` ${p.unit}` : ''} · {p.saleCount} {p.saleCount === 1 ? 'sale' : 'sales'}
            {p.avgUnitPrice ? ` · avg ${kes(p.avgUnitPrice)}` : ''}
          </Text>
        </Card>
      ))}
    </>
  );
}

function SalesBlock({ sales }) {
  if (!sales.sales.length) return <Empty>No sales this day.</Empty>;
  return (
    <>
      <SectionTitle>Receipts ({sales.count})</SectionTitle>
      {sales.sales.map((s) => (
        <Card key={s.id}>
          <View style={styles.rowHead}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{s.saleNumber || `Sale #${s.id}`}</Text>
              <Text style={styles.meta}>
                {prettyDateTime(s.soldAt)} · {s.customer}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Text style={styles.amount}>{kes(s.totalAmount)}</Text>
              <Badge label={s.paymentStatus} color={STATUS_COLOR[s.paymentStatus] ?? colors.muted} />
            </View>
          </View>
          {s.products?.length ? (
            <>
              <Divider />
              <Text style={styles.meta}>{s.products.join(', ')}</Text>
            </>
          ) : null}
          {s.owed > 0 ? (
            <Row label="Still owed" value={kes(s.owed)} valueColor={colors.amber} />
          ) : null}
          <Row
            label="Paid"
            value={`${kes(s.paid)}${s.paymentMethods?.length ? ` · ${s.paymentMethods.map(titleCase).join(', ')}` : ''}`}
          />
        </Card>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.primary, borderColor: colors.primary },
  heroLabel: { color: '#BFDBFE', fontSize: 14 },
  heroValue: { color: '#fff', fontSize: 32, fontWeight: '800', marginVertical: 4 },
  heroSub: { color: '#DBEAFE', fontSize: 13 },
  rowHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  amount: { fontSize: 16, fontWeight: '800', color: colors.text },
  meta: { fontSize: 13, color: colors.muted, marginTop: 4 },
});
