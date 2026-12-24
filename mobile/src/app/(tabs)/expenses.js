import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { kes, prettyDateTime, titleCase, todayYmd } from '../../lib/format';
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

function methodLabel(method) {
  if (method === 'MPESA') return 'M-Pesa';
  if (method === 'CASH') return 'Cash';
  return method || 'Expense';
}

export default function ExpensesScreen() {
  const params = useLocalSearchParams();
  const paramDate = typeof params.date === 'string' ? params.date : null;
  const [date, setDate] = useState(paramDate ?? todayYmd());
  const [seenParam, setSeenParam] = useState(paramDate);
  if (paramDate !== seenParam) {
    setSeenParam(paramDate);
    if (paramDate) setDate(paramDate);
  }
  const { data, error, loading, refreshing, refresh, reload } = useApi(async () => {
    const [summary, expenses] = await Promise.all([api.dailySummary(date), api.expenses(date)]);
    return { summary, expenses: Array.isArray(expenses) ? expenses : [] };
  }, [date]);

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <DateBar date={date} onChange={setDate} />
      {loading ? <Loading /> : null}
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {data && !loading && !error ? <ExpensesBody summary={data.summary} expenses={data.expenses} /> : null}
    </Screen>
  );
}

function ExpensesBody({ summary, expenses }) {
  const { colors } = useTheme();
  const totals = summary.expenses;
  const itemTotal = expenses.reduce((sum, expense) => sum + (Number(expense.amount) || 0), 0);

  return (
    <>
      <MoneyHero
        label="Total expenses"
        value={kes(totals.total)}
        sub={`Cash ${kes(totals.cash)} · M-Pesa ${kes(totals.mpesa)}`}
      />

      <SectionTitle>By category</SectionTitle>
      <Card>
        {totals.byCategory.length === 0 ? (
          <Text style={{ color: colors.muted }}>No expenses recorded.</Text>
        ) : (
          totals.byCategory.map((c) => (
            <Row
              key={c.category}
              label={titleCase(c.category)}
              sub={`${c.count} ${c.count === 1 ? 'entry' : 'entries'}`}
              value={kes(c.amount)}
            />
          ))
        )}
        <Divider />
        <Row label="Total" value={kes(totals.total)} bold />
      </Card>

      <SectionTitle>Each expense</SectionTitle>
      {expenses.length === 0 ? <Empty>No expenses recorded on this day.</Empty> : null}
      {expenses.map((expense) => (
        <Card key={expense.id}>
          <View style={styles.head}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: colors.text }]}>
                {expense.description || titleCase(expense.category)}
              </Text>
              <Text style={[styles.meta, { color: colors.muted }]}>
                {titleCase(expense.category)} · {prettyDateTime(expense.recordedAt)}
              </Text>
            </View>
            <View style={styles.amountCol}>
              <Text style={[styles.amount, { color: colors.text }]}>{kes(expense.amount)}</Text>
              <Badge label={methodLabel(expense.paymentMethod)} color={colors.primary} />
            </View>
          </View>
        </Card>
      ))}
      {expenses.length > 0 ? (
        <Card>
          <Row label="All expenses total" value={kes(itemTotal)} bold />
        </Card>
      ) : null}

      <SectionTitle>How it was paid</SectionTitle>
      <Card>
        <Row label="Paid from cash" value={kes(totals.cash)} />
        <Row label="Paid by M-Pesa" value={kes(totals.mpesa)} />
        <Row label="Total expenses" value={kes(totals.total)} bold />
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  title: { fontSize: 16, fontWeight: '700' },
  meta: { fontSize: 12, marginTop: 2 },
  amountCol: { alignItems: 'flex-end', gap: 6 },
  amount: { fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
