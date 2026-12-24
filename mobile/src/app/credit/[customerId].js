import { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { kes, prettyDateTime } from '../../lib/format';
import {
  Badge,
  Button,
  Card,
  Empty,
  ErrorBox,
  Loading,
  Screen,
  Segmented,
} from '../../components/ui';
import { useTheme } from '../../theme/ThemeProvider';

export default function CreditCustomerScreen() {
  const { colors, radius } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams();
  const customerId =
    typeof params.customerId === 'string' ? params.customerId : 'walk-in';
  const { data, error, loading, refreshing, refresh, reload } = useApi(
    () => api.creditCustomer(customerId),
    [customerId],
  );

  const [paySale, setPaySale] = useState(null);
  const [method, setMethod] = useState('CASH');
  const [amount, setAmount] = useState('');
  const [mpesaReference, setMpesaReference] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const openPay = (sale) => {
    setPaySale(sale);
    setMethod('CASH');
    setAmount(String(sale.owed));
    setMpesaReference('');
  };

  const closePay = () => {
    if (submitting) return;
    setPaySale(null);
    setMpesaReference('');
  };

  const recordPayment = async ({ saleId, saleNumber, owed, paidAmount, payMethod, reference }) => {
    await api.creditPay({
      saleId,
      amount: paidAmount,
      method: payMethod,
      mpesaReference: payMethod === 'MPESA' ? String(reference || '').trim() : undefined,
    });
    const cleared = paidAmount >= owed - 0.01;
    Alert.alert(
      cleared ? 'Debt cleared' : 'Payment recorded',
      cleared
        ? `${data?.customer || 'Customer'} no longer owes on sale ${saleNumber}.`
        : `Recorded ${kes(paidAmount)}. Still owing ${kes(owed - paidAmount)}.`,
    );
  };

  const submitPay = async ({ markCleared = false } = {}) => {
    if (!paySale) return;
    const owed = Number(paySale.owed) || 0;
    const paidAmount = markCleared ? owed : parseFloat(amount);
    if (!paidAmount || paidAmount <= 0) {
      Alert.alert('Enter amount', 'Enter how much was paid.');
      return;
    }
    if (paidAmount > owed + 0.01) {
      Alert.alert('Too much', `They only owe ${kes(owed)}.`);
      return;
    }
    if (method === 'MPESA' && !String(mpesaReference || '').trim()) {
      Alert.alert('M-Pesa reference', 'Enter the M-Pesa confirmation code.');
      return;
    }

    try {
      setSubmitting(true);
      await recordPayment({
        saleId: paySale.id,
        saleNumber: paySale.saleNumber,
        owed,
        paidAmount,
        payMethod: method,
        reference: mpesaReference,
      });
      setPaySale(null);
      reload();
    } catch (e) {
      Alert.alert('Could not record payment', e?.message || 'Try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const confirmClearSale = (sale) => {
    Alert.alert(
      'Mark debt cleared?',
      `Record ${kes(sale.owed)} as paid for sale ${sale.saleNumber}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Cash',
          onPress: async () => {
            try {
              setSubmitting(true);
              await recordPayment({
                saleId: sale.id,
                saleNumber: sale.saleNumber,
                owed: sale.owed,
                paidAmount: sale.owed,
                payMethod: 'CASH',
              });
              reload();
            } catch (e) {
              Alert.alert('Could not clear', e?.message || 'Try again.');
            } finally {
              setSubmitting(false);
            }
          },
        },
        {
          text: 'M-Pesa / other',
          onPress: () => openPay(sale),
        },
      ],
    );
  };

  const confirmClearAll = () => {
    const sales = Array.isArray(data?.sales) ? data.sales : [];
    if (!sales.length) return;
    const total = Number(data.totalOwed) || 0;
    Alert.alert(
      'Clear all debts?',
      `Record ${kes(total)} cash against all ${sales.length} unpaid ${sales.length === 1 ? 'sale' : 'sales'} for ${data.customer}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear all (cash)',
          style: 'destructive',
          onPress: async () => {
            try {
              setSubmitting(true);
              for (const sale of sales) {
                await api.creditPay({
                  saleId: sale.id,
                  amount: sale.owed,
                  method: 'CASH',
                });
              }
              Alert.alert('All cleared', `${data.customer} no longer owes you.`);
              router.back();
            } catch (e) {
              Alert.alert(
                'Stopped early',
                e?.message || 'Some debts may still be open. Refresh and try again.',
              );
              reload();
            } finally {
              setSubmitting(false);
            }
          },
        },
      ],
    );
  };

  const sales = Array.isArray(data?.sales) ? data.sales : [];

  return (
    <>
      <Stack.Screen
        options={{
          title: data?.customer || 'Clear debt',
          headerShown: true,
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: colors.onPrimary,
          headerTitleStyle: { fontWeight: '700' },
        }}
      />
      <Screen refreshing={refreshing} onRefresh={refresh}>
        {loading && !data ? <Loading /> : null}
        {error ? <ErrorBox message={error} onRetry={reload} /> : null}

        {data && !error ? (
          <>
            <Card style={{ backgroundColor: colors.primary, borderColor: colors.primary }}>
              <Text style={{ color: colors.heroMuted, fontSize: 14 }}>Still owed</Text>
              <Text style={[styles.totalValue, { color: colors.onPrimary }]}>{kes(data.totalOwed)}</Text>
              <Text style={{ color: colors.heroSoft, fontSize: 13 }}>
                {sales.length} unpaid {sales.length === 1 ? 'sale' : 'sales'}
              </Text>
            </Card>

            {sales.length > 1 ? (
              <Button
                title={submitting ? 'Clearing…' : 'Clear all debts (cash)'}
                onPress={confirmClearAll}
                disabled={submitting}
              />
            ) : null}

            {sales.length === 0 ? <Empty>No open debt for this customer.</Empty> : null}

            {sales.map((sale) => (
              <Card key={sale.id}>
                <View style={styles.head}>
                  <Text style={[styles.saleNo, { color: colors.text }]}>{sale.saleNumber}</Text>
                  <Badge
                    label={sale.paymentStatus}
                    color={sale.paymentStatus === 'PARTIAL' ? colors.warning : colors.danger}
                  />
                </View>
                <Text style={[styles.meta, { color: colors.muted }]}>{prettyDateTime(sale.soldAt)}</Text>
                {sale.products?.length ? (
                  <Text style={[styles.products, { color: colors.text }]} numberOfLines={2}>
                    {sale.products.join(', ')}
                  </Text>
                ) : null}
                <View style={styles.amounts}>
                  <Text style={[styles.meta, { color: colors.muted }]}>Total {kes(sale.totalAmount)}</Text>
                  {sale.paid > 0 ? <Text style={[styles.meta, { color: colors.muted }]}>Paid {kes(sale.paid)}</Text> : null}
                  <Text style={[styles.owed, { color: colors.warning }]}>Owes {kes(sale.owed)}</Text>
                </View>
                <View style={styles.actions}>
                  <Pressable
                    style={[styles.clearBtn, { backgroundColor: colors.success, borderRadius: radius.sm }]}
                    onPress={() => confirmClearSale(sale)}
                    disabled={submitting}
                  >
                    <Ionicons name="checkmark-circle-outline" size={18} color={colors.onPrimary} />
                    <Text style={[styles.clearBtnText, { color: colors.onPrimary }]}>Mark cleared</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.partialBtn, { borderColor: colors.border, backgroundColor: colors.card, borderRadius: radius.sm }]}
                    onPress={() => openPay(sale)}
                    disabled={submitting}
                  >
                    <Text style={[styles.partialBtnText, { color: colors.primary }]}>Partial pay</Text>
                  </Pressable>
                </View>
              </Card>
            ))}
          </>
        ) : null}
      </Screen>

      <Modal visible={!!paySale} animationType="slide" transparent onRequestClose={closePay}>
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlay }]}>
          <View style={[styles.modalCard, { backgroundColor: colors.elevated }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Record payment</Text>
            {paySale ? (
              <Text style={[styles.modalSub, { color: colors.muted }]}>
                {paySale.saleNumber} · owing {kes(paySale.owed)}
              </Text>
            ) : null}

            <Text style={[styles.fieldLabel, { color: colors.muted }]}>How did they pay?</Text>
            <Segmented
              options={[
                { value: 'CASH', label: 'Cash' },
                { value: 'MPESA', label: 'M-Pesa' },
              ]}
              value={method}
              onChange={setMethod}
            />

            <Text style={[styles.fieldLabel, { color: colors.muted }]}>Amount</Text>
            <TextInput
              style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
              placeholder="0.00"
              placeholderTextColor={colors.muted}
            />

            {method === 'MPESA' ? (
              <>
                <Text style={[styles.fieldLabel, { color: colors.muted }]}>M-Pesa reference</Text>
                <TextInput
                  style={[styles.input, { borderColor: colors.border, color: colors.text, backgroundColor: colors.card }]}
                  autoCapitalize="characters"
                  value={mpesaReference}
                  onChangeText={setMpesaReference}
                  placeholder="e.g. QH7…"
                  placeholderTextColor={colors.muted}
                />
              </>
            ) : null}

            <View style={styles.modalActions}>
              <View style={{ flex: 1 }}>
                <Button title="Cancel" variant="outline" onPress={closePay} disabled={submitting} />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  title={submitting ? 'Saving…' : 'Save payment'}
                  onPress={() => submitPay()}
                  disabled={submitting}
                />
              </View>
            </View>
            {paySale ? (
              <Pressable
                style={styles.fullClearLink}
                disabled={submitting}
                onPress={() => {
                  setAmount(String(paySale.owed));
                  submitPay({ markCleared: true });
                }}
              >
                <Text style={[styles.fullClearText, { color: colors.success }]}>Pay full {kes(paySale.owed)} and clear</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  totalValue: { fontSize: 30, fontWeight: '800', marginVertical: 4 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  saleNo: { fontSize: 16, fontWeight: '700', flex: 1 },
  meta: { fontSize: 13, marginTop: 4 },
  products: { fontSize: 13, marginTop: 6 },
  amounts: { marginTop: 8, gap: 2 },
  owed: { fontSize: 16, fontWeight: '800', marginTop: 4 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  clearBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    minHeight: 48,
  },
  clearBtnText: { fontWeight: '700' },
  partialBtn: {
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderWidth: 1,
    minHeight: 48,
  },
  partialBtnText: { fontWeight: '600' },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
    gap: 10,
    paddingBottom: 28,
  },
  modalTitle: { fontSize: 18, fontWeight: '700' },
  modalSub: { fontSize: 14, marginBottom: 4 },
  fieldLabel: { fontSize: 13, fontWeight: '600', marginTop: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 48,
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  fullClearLink: { alignItems: 'center', paddingVertical: 8 },
  fullClearText: { fontWeight: '700' },
});
