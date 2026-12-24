import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { kes, titleCase, todayYmd } from '../../lib/format';
import { DateBar } from '../../components/DateBar';
import {
  Badge,
  Card,
  Divider,
  ErrorBox,
  Loading,
  MoneyHero,
  Row,
  Screen,
  SectionTitle,
} from '../../components/ui';
import { useTheme } from '../../theme/ThemeProvider';

export default function TodayScreen() {
  const params = useLocalSearchParams();
  const paramDate = typeof params.date === 'string' ? params.date : null;
  const [date, setDate] = useState(paramDate ?? todayYmd());
  const [seenParam, setSeenParam] = useState(paramDate);
  if (paramDate !== seenParam) {
    setSeenParam(paramDate);
    if (paramDate) setDate(paramDate);
  }

  const { data, error, loading, refreshing, refresh, reload } = useApi(() => api.dailySummary(date), [date]);

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DateBar date={date} onChange={setDate} />
      {loading ? <Loading /> : null}
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {data && !loading && !error ? <Summary data={data} /> : null}
    </Screen>
  );
}

function Summary({ data }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { sales, collected, expenses, drawer, stockCheck, sessionStatus } = data;
  const stockColors = {
    SHORT: colors.danger,
    EXCESS: colors.warning,
    BALANCED: colors.success,
    PENDING: colors.muted,
  };

  return (
    <>
      <MoneyHero
        label="Cash that should be in the drawer"
        value={kes(drawer.expectedCash)}
        valueColor={drawer.expectedCash < 0 ? '#FECACA' : undefined}
        sub={`Cash received ${kes(collected.cash)} − cash expenses ${kes(expenses.cash)}`}
      >
        <View style={styles.heroRow}>
          <Text style={[styles.heroSmall, { color: colors.heroSoft }]}>Expected cash balance</Text>
          <Text style={[styles.heroSmallValue, { color: colors.onPrimary }]}>{kes(drawer.expectedCash)}</Text>
        </View>
        <View style={styles.heroRow}>
          <Text style={[styles.heroSmall, { color: colors.heroSoft }]}>Cash received</Text>
          <Text style={[styles.heroSmallValue, { color: colors.onPrimary }]}>{kes(collected.cash)}</Text>
        </View>
        <View style={styles.heroRow}>
          <Text style={[styles.heroSmall, { color: colors.heroSoft }]}>Cash expenses</Text>
          <Text style={[styles.heroSmallValue, { color: colors.onPrimary }]}>{kes(expenses.cash)}</Text>
        </View>
        <View style={styles.heroRow}>
          <Text style={[styles.heroSmall, { color: colors.heroSoft }]}>M-Pesa after expenses</Text>
          <Text style={[styles.heroSmallValue, { color: colors.onPrimary }]}>{kes(drawer.netMpesa)}</Text>
        </View>
        <Text style={[styles.session, { color: colors.heroMuted }]}>
          {sessionStatus === 'OPEN' ? 'Session still open' : sessionStatus === 'CLOSED' ? 'Session closed' : 'No session this day'}
        </Text>
      </MoneyHero>

      <SectionTitle
        right={
          <Pressable onPress={() => router.push({ pathname: '/sales', params: { date: data.date } })}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>Details</Text>
          </Pressable>
        }
      >
        Sales ({sales.count})
      </SectionTitle>
      <Card>
        <Row label="Total sold" value={kes(sales.total)} bold />
        <Text style={[styles.meta, { color: colors.muted }]}>
          {sales.count} {sales.count === 1 ? 'transaction' : 'transactions'}
        </Text>
        <Divider />
        <Row label="Paid in cash" value={kes(sales.cash)} />
        <Row label="Paid by M-Pesa" value={kes(sales.mpesa)} />
        <Row
          label="On credit (not yet paid)"
          value={kes(sales.credit)}
          valueColor={sales.credit > 0 ? colors.warning : undefined}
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

      <SectionTitle
        right={
          <Pressable onPress={() => router.push({ pathname: '/expenses', params: { date: data.date } })}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>Details</Text>
          </Pressable>
        }
      >
        Expenses
      </SectionTitle>
      <Card>
        {expenses.byCategory.length === 0 ? (
          <Text style={{ color: colors.muted }}>No expenses recorded.</Text>
        ) : (
          expenses.byCategory.map((c) => (
            <Row
              key={c.category}
              label={titleCase(c.category)}
              sub={`${c.count} ${c.count === 1 ? 'entry' : 'entries'}`}
              value={kes(c.amount)}
            />
          ))
        )}
        <Divider />
        <Row label="Paid from cash" value={kes(expenses.cash)} />
        <Row label="Paid by M-Pesa" value={kes(expenses.mpesa)} />
        <Row label="Total expenses" value={kes(expenses.total)} bold />
      </Card>

      <SectionTitle
        right={
          <Pressable onPress={() => router.push({ pathname: '/stock', params: { date: data.date } })}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>Full check</Text>
          </Pressable>
        }
      >
        Stock check
      </SectionTitle>
      <Card>
        {!stockCheck ? (
          <Text style={{ color: colors.muted }}>No stock session on this day.</Text>
        ) : (
          <>
            <View style={styles.stockHead}>
              <Badge label={stockCheck.status} color={stockColors[stockCheck.status] ?? colors.muted} />
              <Text style={[styles.stockAmount, { color: stockColors[stockCheck.status] ?? colors.text }]}>
                {stockCheck.status === 'PENDING'
                  ? 'Waiting for closing'
                  : stockCheck.status === 'BALANCED'
                    ? 'All meat accounted for'
                    : kes(Math.abs(stockCheck.difference ?? 0))}
              </Text>
            </View>
            {stockCheck.shortProducts?.length ? (
              <>
                <Divider />
                {stockCheck.shortProducts.map((p) => (
                  <Row
                    key={p.product}
                    label={p.product}
                    value={`${kes(Math.abs(p.difference ?? 0))} short`}
                    valueColor={colors.danger}
                  />
                ))}
              </>
            ) : stockCheck.status !== 'PENDING' ? (
              <Text style={[styles.meta, { color: colors.muted }]}>No shortages on this day.</Text>
            ) : null}
          </>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  heroRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  heroSmall: { fontSize: 14 },
  heroSmallValue: { fontSize: 14, fontWeight: '700' },
  session: { fontSize: 12, marginTop: 10 },
  meta: { fontSize: 12, marginTop: 2 },
  stockHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stockAmount: { fontSize: 18, fontWeight: '800' },
});
