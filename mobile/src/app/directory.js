import { Linking, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { api } from '../lib/api';
import { useApi } from '../lib/useApi';
import { kes, titleCase } from '../lib/format';
import {
  Badge,
  Card,
  colors,
  ErrorBox,
  Loading,
  Screen,
  SectionTitle,
} from '../components/ui';

const KINDS = {
  products: {
    title: 'Products',
    load: () => api.products(),
  },
  customers: {
    title: 'Customers',
    load: () => api.customers(),
  },
  suppliers: {
    title: 'Suppliers',
    load: () => api.suppliers(),
  },
  partners: {
    title: 'Partners',
    load: () => api.partners(),
  },
};

export default function DirectoryScreen() {
  const params = useLocalSearchParams();
  const kind = typeof params.kind === 'string' && KINDS[params.kind] ? params.kind : 'products';
  const config = KINDS[kind];
  const { data, error, loading, refreshing, refresh, reload } = useApi(config.load, [kind]);

  return (
    <>
      <Stack.Screen
        options={{
          title: config.title,
          headerShown: true,
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '700' },
        }}
      />
      <Screen refreshing={refreshing} onRefresh={refresh}>
        {loading && !data ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={reload} /> : null}
        {data ? (
          <>
            <Card style={styles.hero}>
              <Text style={styles.heroValue}>{data.count}</Text>
              <Text style={styles.heroSub}>
                {data.active != null ? `${data.active} active` : config.title}
                {data.wholesale != null ? ` · ${data.wholesale} wholesale` : ''}
                {data.credit != null ? ` · ${data.credit} on credit` : ''}
              </Text>
            </Card>
            <SectionTitle>{config.title}</SectionTitle>
            {kind === 'products'
              ? data.items.map((p) => <ProductCard key={p.id} item={p} />)
              : null}
            {kind === 'customers'
              ? data.items.map((c) => <CustomerCard key={c.id} item={c} />)
              : null}
            {kind === 'suppliers'
              ? data.items.map((s) => <ContactCard key={s.id} item={s} />)
              : null}
            {kind === 'partners'
              ? data.items.map((p) => <ContactCard key={p.id} item={p} />)
              : null}
          </>
        ) : null}
      </Screen>
    </>
  );
}

function ProductCard({ item }) {
  return (
    <Card style={!item.isActive ? styles.inactive : undefined}>
      <View style={styles.head}>
        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.amount}>{kes(item.defaultPrice)}</Text>
      </View>
      <Text style={styles.meta}>
        {item.unit} · {titleCase(item.category)} · {titleCase(item.segment)}
      </Text>
      {item.wholesalePrice != null ? (
        <Text style={styles.meta}>Wholesale {kes(item.wholesalePrice)}</Text>
      ) : null}
      {item.parentProduct ? <Text style={styles.meta}>From {item.parentProduct}</Text> : null}
      {!item.isActive ? <Badge label="Inactive" color={colors.muted} /> : null}
    </Card>
  );
}

function CustomerCard({ item }) {
  return (
    <Card style={!item.isActive ? styles.inactive : undefined}>
      <View style={styles.head}>
        <Text style={styles.name}>{item.name}</Text>
        <Badge
          label={item.isWholesale ? 'Wholesale' : titleCase(item.type)}
          color={item.isWholesale ? colors.amber : colors.primary}
        />
      </View>
      {item.phone ? (
        <Text style={styles.link} onPress={() => Linking.openURL(`tel:${item.phone}`)}>
          {item.phone}
        </Text>
      ) : null}
      <Text style={styles.meta}>
        {item.creditEnabled ? `Credit on${item.creditLimit != null ? ` · limit ${kes(item.creditLimit)}` : ''}` : 'No credit'}
        {item.paymentTerms ? ` · ${item.paymentTerms}` : ''}
      </Text>
      {!item.isActive ? <Badge label="Inactive" color={colors.muted} /> : null}
    </Card>
  );
}

function ContactCard({ item }) {
  return (
    <Card style={!item.isActive ? styles.inactive : undefined}>
      <Text style={styles.name}>{item.name}</Text>
      {item.contactPerson ? <Text style={styles.meta}>{item.contactPerson}</Text> : null}
      {item.phone ? (
        <Text style={styles.link} onPress={() => Linking.openURL(`tel:${item.phone}`)}>
          {item.phone}
        </Text>
      ) : null}
      {item.email ? <Text style={styles.meta}>{item.email}</Text> : null}
      {item.address ? <Text style={styles.meta}>{item.address}</Text> : null}
      {item.notes ? <Text style={styles.meta}>{item.notes}</Text> : null}
      {!item.isActive ? <Badge label="Inactive" color={colors.muted} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.primary, borderColor: colors.primary },
  heroValue: { color: '#fff', fontSize: 32, fontWeight: '800' },
  heroSub: { color: '#DBEAFE', fontSize: 13, marginTop: 4 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  name: { fontSize: 16, fontWeight: '700', color: colors.text, flex: 1 },
  amount: { fontSize: 16, fontWeight: '800', color: colors.text },
  meta: { fontSize: 13, color: colors.muted, marginTop: 4 },
  link: { fontSize: 14, color: colors.primary, fontWeight: '600', marginTop: 6 },
  inactive: { opacity: 0.65 },
});
