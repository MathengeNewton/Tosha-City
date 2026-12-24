import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { kes, todayYmd } from '../lib/format';
import { DateBar } from '../components/DateBar';
import {
  Badge,
  Card,
  Divider,
  Empty,
  ErrorBox,
  Loading,
  Row,
  Screen,
  SectionTitle,
  Segmented,
} from '../components/ui';
import { useTheme } from '../theme/ThemeProvider';

function stockColors(colors) {
  return {
    SHORT: colors.danger,
    EXCESS: colors.warning,
    BALANCED: colors.success,
    PENDING: colors.muted,
  };
}

const STATUS_ORDER = { SHORT: 0, EXCESS: 1, PENDING: 2, BALANCED: 3 };

function qty(value, unit) {
  if (value == null) return '—';
  const n = Number(value);
  const text = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '');
  return unit ? `${text} ${unit}` : text;
}

function statusLabel(status, difference) {
  if (status === 'PENDING') return 'Waiting for closing';
  if (status === 'BALANCED') return 'Balanced';
  const amount = kes(Math.abs(difference ?? 0));
  return status === 'SHORT' ? `${amount} short` : `${amount} excess`;
}

export default function ReconciliationScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams();
  const paramDate = typeof params.date === 'string' ? params.date : null;
  const [date, setDate] = useState(paramDate ?? todayYmd());
  const [filter, setFilter] = useState('ALL');
  const [seenParam, setSeenParam] = useState(paramDate);
  if (paramDate !== seenParam) {
    setSeenParam(paramDate);
    if (paramDate) setDate(paramDate);
  }

  const { data, error, loading, refreshing, refresh, reload } = useApi(
    () => api.reconciliation(date),
    [date],
  );
  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DateBar date={date} onChange={setDate} />

      <Text style={[styles.formula, { color: colors.muted }]}>
        Sold by stock = Opening + Incoming − Closing − Waste − Shared/used. Compared with kg sold in sales ×
        standard price.
      </Text>

      <Segmented
        options={[
          { value: 'ALL', label: 'All' },
          { value: 'SHORT', label: 'Short' },
          { value: 'EXCESS', label: 'Excess' },
          { value: 'PENDING', label: 'Open' },
        ]}
        value={filter}
        onChange={setFilter}
      />

      {loading ? <Loading /> : null}
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {data && !loading && !error ? <Body data={data} filter={filter} /> : null}
    </Screen>
  );
}

function Body({ data, filter }) {
  if (!data.sessions.length) {
    return <Empty>No stock session on this day.</Empty>;
  }

  return data.sessions.map((sessionData, index) => (
    <SessionBlock
      key={sessionData.session.id}
      data={sessionData}
      filter={filter}
      showSessionLabel={data.sessions.length > 1}
      index={index}
    />
  ));
}

function SessionBlock({ data, filter, showSessionLabel, index }) {
  const { colors } = useTheme();
  const STOCK_COLORS = stockColors(colors);
  const { session, rows, totals, payments } = data;

  const filtered = useMemo(() => {
    const list = filter === 'ALL' ? rows : rows.filter((r) => r.status === filter);
    return [...list].sort((a, b) => {
      const byStatus = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
      if (byStatus !== 0) return byStatus;
      return Math.abs(b.difference ?? 0) - Math.abs(a.difference ?? 0);
    });
  }, [rows, filter]);

  return (
    <View style={{ gap: 12 }}>
      {showSessionLabel ? (
        <SectionTitle>
          Session {index + 1} · {session.status}
        </SectionTitle>
      ) : null}

      <Card>
        <View style={styles.summaryHead}>
          <Badge label={totals.status} color={STOCK_COLORS[totals.status]} />
          <Text style={[styles.summaryDiff, { color: STOCK_COLORS[totals.status] }]}>
            {totals.status === 'PENDING'
              ? 'Closing not counted yet'
              : totals.status === 'BALANCED'
                ? 'All meat accounted for'
                : kes(Math.abs(totals.difference))}
          </Text>
        </View>
        <Divider />
        <Row label="Expected from stock" value={totals.expectedValue == null ? '—' : kes(totals.expectedValue)} />
        <Row label="Recorded in sales" value={kes(totals.salesValue)} />
        {totals.priceAdjustment > 0 ? (
          <Row
            label="Sold below standard price"
            sub="Not counted as short"
            value={kes(totals.priceAdjustment)}
            valueColor={colors.muted}
          />
        ) : null}
        <Row
          label="Products checked"
          value={`${totals.productsChecked}${totals.productsPending ? ` · ${totals.productsPending} waiting` : ''}`}
        />
      </Card>

      <SectionTitle>Products ({filtered.length})</SectionTitle>
      {filtered.length === 0 ? (
        <Empty>No products in this filter.</Empty>
      ) : (
        filtered.map((row) => <ProductCard key={row.productId} row={row} />)
      )}

      <SectionTitle>Payments that day</SectionTitle>
      <Card>
        <Row label="Total sales" value={kes(payments.totalSales)} bold />
        <Divider />
        <Row label="Cash" value={kes(payments.cash)} />
        <Row label="M-Pesa" value={kes(payments.mpesa)} />
        {payments.other > 0 ? <Row label="Other paid" value={kes(payments.other)} /> : null}
        <Row
          label="Still on credit"
          value={kes(payments.creditOutstanding)}
          valueColor={payments.creditOutstanding > 0 ? colors.warning : undefined}
        />
      </Card>
    </View>
  );
}

function ProductCard({ row }) {
  const { colors } = useTheme();
  const STOCK_COLORS = stockColors(colors);
  const tint =
    row.status === 'SHORT' ? colors.shortSurface : row.status === 'EXCESS' ? colors.excessSurface : undefined;

  return (
    <Card style={tint ? { backgroundColor: tint, borderColor: `${STOCK_COLORS[row.status]}33` } : undefined}>
      <View style={styles.productHead}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.productName, { color: colors.text }]}>{row.product}</Text>
          <Text style={[styles.productSub, { color: colors.muted }]}>{kes(row.price)} / {row.unit}</Text>
        </View>
        <Badge label={row.status} color={STOCK_COLORS[row.status]} />
      </View>
      <Text style={[styles.resultLine, { color: STOCK_COLORS[row.status] }]}>
        {statusLabel(row.status, row.difference)}
      </Text>
      <Divider />
      <View style={styles.grid}>
        <Metric label="Opening" value={qty(row.opening, row.unit)} />
        <Metric label="Incoming" value={qty(row.incoming, row.unit)} />
        <Metric label="Closing" value={qty(row.closing, row.unit)} />
        <Metric label="Waste" value={qty(row.wastage, row.unit)} accent={row.wastage > 0 ? colors.danger : undefined} />
        <Metric label="Shared / used" value={qty(row.sharedOrUsed, row.unit)} />
        <Metric label="Sold by stock" value={qty(row.soldByStock, row.unit)} bold />
        <Metric label="Sold in sales" value={qty(row.soldInSales, row.unit)} bold />
        <Metric label="Expected" value={row.expectedValue == null ? '—' : kes(row.expectedValue)} />
        <Metric label="Sales value" value={kes(row.salesValue)} />
      </View>
      {row.priceAdjustment > 0 ? (
        <Text style={[styles.note, { color: colors.muted }]}>
          {kes(row.priceAdjustment)} sold below standard price (not counted as short).
        </Text>
      ) : null}
    </Card>
  );
}

function Metric({ label, value, bold, accent }) {
  const { colors } = useTheme();
  return (
    <View style={styles.metric}>
      <Text style={[styles.metricLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.metricValue, { color: colors.text }, bold && styles.bold, accent && { color: accent }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  formula: { fontSize: 12, lineHeight: 18 },
  summaryHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  summaryDiff: { fontSize: 18, fontWeight: '700' },
  productHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  productName: { fontSize: 16, fontWeight: '700' },
  productSub: { fontSize: 12, marginTop: 2 },
  resultLine: { fontSize: 14, fontWeight: '700', marginTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  metric: { width: '33.33%', paddingHorizontal: 6, paddingVertical: 8 },
  metricLabel: { fontSize: 11, marginBottom: 2 },
  metricValue: { fontSize: 14, fontVariant: ['tabular-nums'] },
  bold: { fontWeight: '700' },
  note: { fontSize: 12, marginTop: 8 },
});
