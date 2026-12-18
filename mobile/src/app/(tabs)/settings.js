import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../../lib/auth';
import { api } from '../../lib/api';
import { disablePush, enablePush, isPushEnabled } from '../../lib/push';
import { Button, Card, colors, Row, Screen, SectionTitle } from '../../components/ui';

function NavRow({ label, sub, onPress, icon, last }) {
  return (
    <Pressable onPress={onPress} style={[styles.navRow, last && { borderBottomWidth: 0 }]}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={styles.navLabel}>{label}</Text>
        {sub ? <Text style={styles.navSub}>{sub}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [pushOn, setPushOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    isPushEnabled().then(setPushOn);
  }, []);

  const togglePush = async (next) => {
    setBusy(true);
    setMessage(null);
    try {
      if (next) {
        const result = await enablePush();
        setPushOn(result.ok);
        setMessage(result.message);
      } else {
        await disablePush();
        setPushOn(false);
        setMessage('Notifications are off.');
      }
    } catch (e) {
      setMessage(e?.message ?? 'Could not change notifications.');
    } finally {
      setBusy(false);
    }
  };

  const sendTest = async () => {
    try {
      const { sent } = await api.testPush();
      setMessage(sent ? 'Test notification sent.' : 'Turn notifications on first.');
    } catch (e) {
      setMessage(e?.message ?? 'Could not send a test notification.');
    }
  };

  const confirmLogout = () =>
    Alert.alert('Log out?', 'You will stop getting notifications on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: logout },
    ]);

  return (
    <Screen>
      <SectionTitle>Directory</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <NavRow
          icon="pricetag-outline"
          label="Products"
          sub="Prices and units"
          onPress={() => router.push({ pathname: '/directory', params: { kind: 'products' } })}
        />
        <NavRow
          icon="person-outline"
          label="Customers"
          sub="Wholesale, credit, contacts"
          onPress={() => router.push({ pathname: '/directory', params: { kind: 'customers' } })}
        />
        <NavRow
          icon="bus-outline"
          label="Suppliers"
          sub="Who delivers meat and goods"
          onPress={() => router.push({ pathname: '/directory', params: { kind: 'suppliers' } })}
        />
        <NavRow
          icon="handshake-outline"
          label="Partners"
          sub="Stock share partners"
          onPress={() => router.push({ pathname: '/directory', params: { kind: 'partners' } })}
          last
        />
      </Card>

      <SectionTitle>Reports</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <NavRow
          icon="people-outline"
          label="Who owes me"
          sub="Unpaid credit by customer"
          onPress={() => router.push('/credit')}
        />
        <NavRow
          icon="warning-outline"
          label="Warnings"
          sub="Short stock and unusual sales"
          onPress={() => router.push('/alerts')}
        />
        <NavRow
          icon="stats-chart-outline"
          label="Trends"
          sub="Sales and expenses over days"
          onPress={() => router.push('/trends')}
          last
        />
      </Card>

      <SectionTitle>Account</SectionTitle>
      <Card>
        <Row label="Logged in as" value={user?.username ?? ''} />
        {user?.email ? <Row label="Email" value={user.email} /> : null}
      </Card>

      <SectionTitle>Notifications</SectionTitle>
      <Card>
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.switchLabel}>Evening summary and serious warnings</Text>
            <Text style={styles.switchSub}>Sent when the day is closed (or at 9 pm) and when a sale is deleted or sold far below price.</Text>
          </View>
          <Switch value={pushOn} onValueChange={togglePush} disabled={busy} trackColor={{ true: colors.primary }} />
        </View>
        {pushOn ? <Button title="Send a test notification" variant="outline" onPress={sendTest} /> : null}
        {message ? <Text style={styles.message}>{message}</Text> : null}
      </Card>

      <SectionTitle>About</SectionTitle>
      <Card>
        <Row label="App version" value={Constants.expoConfig?.version ?? ''} />
      </Card>

      <Button title="Log out" variant="outline" onPress={confirmLogout} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  switchLabel: { fontSize: 15, color: colors.text, fontWeight: '600' },
  switchSub: { fontSize: 12, color: colors.muted, marginTop: 4 },
  message: { marginTop: 10, color: colors.muted, fontSize: 13 },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  navLabel: { fontSize: 15, fontWeight: '600', color: colors.text },
  navSub: { fontSize: 12, color: colors.muted, marginTop: 2 },
});
