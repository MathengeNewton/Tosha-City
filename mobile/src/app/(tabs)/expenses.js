import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { kes, prettyDateTime, titleCase, todayYmd } from '../../lib/format';
import { DateBar } from '../../components/DateBar';
import {
  Card,
  colors,
  Divider,
  Empty,
  ErrorBox,
  Loading,
  Row,
  Screen,
  SectionTitle,
} from '../../components/ui';

export default function ExpensesScreen() {
  const [date, setDate] = useState(todayYmd());
  const { data, error, loading, refreshing, refresh, reload } = useApi(
    () => api.expenses({ from: date, to: date }),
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
            <Text style={styles.heroLabel}>Expenses</Text>
            <Text style={styles.heroValue}>{kes(data.total)}</Text>
            <Text style={styles.heroSub}>
              Cash {kes(data.cash)} · M-Pesa {kes(data.mpesa)}
            </Text>
          </Card>

          <SectionTitle>By category</SectionTitle>
          <Card>
            {data.byCategory.length === 0 ? (
              <Text style={{ color: colors.muted }}>No expenses this day.</Text>
            ) : (
              data.byCategory.map((c) => (
                <Row
                  key={c.category}
                  label={titleCase(c.category)}
                  sub={`${c.count} ${c.count === 1 ? 'entry' : 'entries'}`}
                  value={kes(c.amount)}
                />
              ))
            )}
            {data.byCategory.length > 0 ? (
              <>
                <Divider />
                <Row label="Total" value={kes(data.total)} bold />
              </>
            ) : null}
          </Card>

          <SectionTitle>Entries ({data.items.length})</SectionTitle>
          {data.items.length === 0 ? (
            <Empty>No expense entries this day.</Empty>
          ) : (
            data.items.map((e) => (
              <Card key={e.id}>
                <View style={styles.rowHead}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.name}>{titleCase(e.category)}</Text>
                    <Text style={styles.meta}>
                      {prettyDateTime(e.recordedAt)}
                      {e.recordedBy ? ` · ${e.recordedBy}` : ''}
                    </Text>
                  </View>
                  <Text style={styles.amount}>{kes(e.amount)}</Text>
                </View>
                {e.description ? <Text style={styles.desc}>{e.description}</Text> : null}
                <Text style={styles.meta}>{titleCase(e.paymentMethod)}</Text>
              </Card>
            ))
          )}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.primary, borderColor: colors.primary },
  heroLabel: { color: '#BFDBFE', fontSize: 14 },
  heroValue: { color: '#fff', fontSize: 32, fontWeight: '800', marginVertical: 4 },
  heroSub: { color: '#DBEAFE', fontSize: 13 },
  rowHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  amount: { fontSize: 16, fontWeight: '800', color: colors.text },
  meta: { fontSize: 13, color: colors.muted, marginTop: 4 },
  desc: { fontSize: 14, color: colors.text, marginTop: 8 },
});
