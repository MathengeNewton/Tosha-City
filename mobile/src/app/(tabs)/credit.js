import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { kes, prettyDateTime } from '../../lib/format';
import { Card, Empty, ErrorBox, Loading, MoneyHero, Screen } from '../../components/ui';
import { useTheme } from '../../theme/ThemeProvider';

export default function CreditScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { data, error, loading, refreshing, refresh, reload } = useApi(() => api.credit(), []);
  const customers = Array.isArray(data?.customers) ? data.customers : [];

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      {loading && !data ? <Loading /> : null}
      {error ? <ErrorBox message={error} onRetry={reload} /> : null}
      {data && !error ? (
        <>
          <MoneyHero
            label="Total owed to you"
            value={kes(data.totalOwed)}
            sub={`${customers.length} ${customers.length === 1 ? 'customer' : 'customers'}`}
          />

          {customers.length === 0 ? <Empty>Nobody owes you money right now.</Empty> : null}

          {customers.map((c) => {
            const id = c.customerId != null ? String(c.customerId) : 'walk-in';
            return (
              <Pressable key={id} onPress={() => router.push(`/credit/${encodeURIComponent(id)}`)}>
                <Card>
                  <View style={styles.head}>
                    <Text style={[styles.name, { color: colors.text }]}>{c.customer}</Text>
                    <Text style={[styles.owed, { color: colors.warning }]}>{kes(c.owed)}</Text>
                  </View>
                  <Text style={[styles.meta, { color: colors.muted }]}>
                    {c.sales} unpaid {c.sales === 1 ? 'sale' : 'sales'} · oldest {prettyDateTime(c.oldestUnpaid)}
                  </Text>
                  <View style={styles.row}>
                    {c.phone ? (
                      <Pressable style={styles.call} onPress={() => Linking.openURL(`tel:${c.phone}`)}>
                        <Ionicons name="call-outline" size={16} color={colors.primary} />
                        <Text style={[styles.callText, { color: colors.primary }]}>{c.phone}</Text>
                      </Pressable>
                    ) : (
                      <View />
                    )}
                    <View style={styles.clearHint}>
                      <Text style={[styles.clearHintText, { color: colors.primary }]}>Clear debt</Text>
                      <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                    </View>
                  </View>
                </Card>
              </Pressable>
            );
          })}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  name: { fontSize: 16, fontWeight: '600', flex: 1 },
  owed: { fontSize: 16, fontWeight: '800' },
  meta: { fontSize: 13, marginTop: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  call: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  callText: { fontWeight: '600' },
  clearHint: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  clearHintText: { fontWeight: '700', fontSize: 13 },
});
