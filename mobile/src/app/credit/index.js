import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { RequireAuth } from '../../components/RequireAuth';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { kes, prettyDateTime } from '../../lib/format';
import { Card, colors, Empty, ErrorBox, Loading, Screen } from '../../components/ui';

export default function CreditScreen() {
  return (
    <RequireAuth>
      <CreditBody />
    </RequireAuth>
  );
}

function CreditBody() {
  const router = useRouter();
  const { data, error, loading, refreshing, refresh, reload } = useApi(() => api.credit(), []);
  const customers = Array.isArray(data?.customers) ? data.customers : [];

  return (
    <>
      <Stack.Screen
        options={{
          title: 'Who owes me',
          headerShown: true,
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '700' },
        }}
      />
      <Screen refreshing={refreshing} onRefresh={refresh}>
        {loading && !data ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={reload} /> : null}
        {data && !error ? (
          <>
            <Card style={styles.total}>
              <Text style={styles.totalLabel}>Total owed to you</Text>
              <Text style={styles.totalValue}>{kes(data.totalOwed)}</Text>
              <Text style={styles.totalSub}>
                {customers.length} {customers.length === 1 ? 'customer' : 'customers'}
              </Text>
            </Card>

            {customers.length === 0 ? <Empty>Nobody owes you money right now.</Empty> : null}

            {customers.map((c) => {
              const id = c.customerId != null ? String(c.customerId) : 'walk-in';
              return (
                <Pressable
                  key={id}
                  onPress={() => router.push(`/credit/${encodeURIComponent(id)}`)}
                >
                  <Card>
                    <View style={styles.head}>
                      <Text style={styles.name}>{c.customer}</Text>
                      <Text style={styles.owed}>{kes(c.owed)}</Text>
                    </View>
                    <Text style={styles.meta}>
                      {c.sales} unpaid {c.sales === 1 ? 'sale' : 'sales'} · oldest{' '}
                      {prettyDateTime(c.oldestUnpaid)}
                    </Text>
                    <View style={styles.row}>
                      {c.phone ? (
                        <Pressable
                          style={styles.call}
                          onPress={(e) => {
                            e?.stopPropagation?.();
                            Linking.openURL(`tel:${c.phone}`);
                          }}
                        >
                          <Ionicons name="call-outline" size={16} color={colors.primary} />
                          <Text style={styles.callText}>{c.phone}</Text>
                        </Pressable>
                      ) : (
                        <View />
                      )}
                      <View style={styles.clearHint}>
                        <Text style={styles.clearHintText}>Clear debt</Text>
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
    </>
  );
}

const styles = StyleSheet.create({
  total: { backgroundColor: colors.primary, borderColor: colors.primary },
  totalLabel: { color: '#BFDBFE', fontSize: 14 },
  totalValue: { color: '#fff', fontSize: 30, fontWeight: '800', marginVertical: 4 },
  totalSub: { color: '#DBEAFE', fontSize: 13 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  name: { fontSize: 16, fontWeight: '600', color: colors.text, flex: 1 },
  owed: { fontSize: 16, fontWeight: '800', color: colors.amber },
  meta: { fontSize: 13, color: colors.muted, marginTop: 4 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  call: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 },
  callText: { color: colors.primary, fontWeight: '600' },
  clearHint: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  clearHintText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
});
