import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { addDaysYmd, kes, prettyDay, todayYmd } from '../lib/format';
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
} from '../components/ui';

const STOCK_COLORS = {
  SHORT: colors.red,
  EXCESS: colors.amber,
  BALANCED: colors.green,
  PENDING: colors.muted,
};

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
  const isToday = date >= todayYmd();

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Stock check',
          headerShown: true,
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '700' },
        }}
      />
      <Screen refreshing={refreshing} onRefresh={refresh}>
        <View style={styles.dateBar}>
          <Pressable hitSlop={12} onPress={() => setDate(addDaysYmd(date, -1))} style={styles.dateBtn}>
            <Ionicons name="chevron-back" size={22} color={colors.primary} />
          </Pressable>
          <Pressable onPress={() => setDate(todayYmd())}>
            <Text style={styles.dateText}>{prettyDay(date)}</Text>
            <Text style={styles.dateSub}>{date}</Text>
          </Pressable>
          <Pressable
            hitSlop={12}
            disabled={isToday}
            onPress={() => setDate(addDaysYmd(date, 1))}
            style={[styles.dateBtn, isToday && { opacity: 0.3 }]}
          >
            <Ionicons name="chevron-forward" size={22} color={colors.primary} />
          </Pressable>
        </View>

        <Text style={styles.formula}>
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
    </>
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
          valueColor={payments.creditOutstanding > 0 ? colors.amber : undefined}
        />
      </Card>
    </View>
  );
}

function ProductCard({ row }) {
  const tint =
    row.status === 'SHORT' ? '#FEF2F2' : row.status === 'EXCESS' ? '#FFFBEB' : undefined;

  return (
    <Card style={tint ? { backgroundColor: tint, borderColor: `${STOCK_COLORS[row.status]}33` } : undefined}>
      <View style={styles.productHead}>
        <View style={{ flex: 1 }}>
          <Text style={styles.productName}>{row.product}</Text>
          <Text style={styles.productSub}>{kes(row.price)} / {row.unit}</Text>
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
        <Metric label="Waste" value={qty(row.wastage, row.unit)} accent={row.wastage > 0 ? colors.red : undefined} />
        <Metric label="Shared / used" value={qty(row.sharedOrUsed, row.unit)} />
        <Metric label="Sold by stock" value={qty(row.soldByStock, row.unit)} bold />
        <Metric label="Sold in sales" value={qty(row.soldInSales, row.unit)} bold />
        <Metric label="Expected" value={row.expectedValue == null ? '—' : kes(row.expectedValue)} />
        <Metric label="Sales value" value={kes(row.salesValue)} />
      </View>
      {row.priceAdjustment > 0 ? (
        <Text style={styles.note}>
          {kes(row.priceAdjustment)} sold below standard price (not counted as short).
        </Text>
      ) : null}
    </Card>
  );
}

function Metric({ label, value, bold, accent }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, bold && styles.bold, accent && { color: accent }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dateBtn: { padding: 8 },
  dateText: { fontSize: 17, fontWeight: '700', textAlign: 'center', color: colors.text },
  dateSub: { fontSize: 12, color: colors.muted, textAlign: 'center' },
  formula: { fontSize: 12, color: colors.muted, lineHeight: 18 },
  summaryHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  summaryDiff: { fontSize: 18, fontWeight: '700' },
  productHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  productName: { fontSize: 16, fontWeight: '700', color: colors.text },
  productSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  resultLine: { fontSize: 14, fontWeight: '700', marginTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  metric: { width: '33.33%', paddingHorizontal: 6, paddingVertical: 8 },
  metricLabel: { fontSize: 11, color: colors.muted, marginBottom: 2 },
  metricValue: { fontSize: 14, color: colors.text, fontVariant: ['tabular-nums'] },
  bold: { fontWeight: '700' },
  note: { fontSize: 12, color: colors.muted, marginTop: 8 },
});
