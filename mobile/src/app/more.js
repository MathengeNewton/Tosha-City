import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../lib/auth';
import { api } from '../lib/api';
import { disablePush, enablePush, isPushEnabled } from '../lib/push';
import { Button, Card, Row, Screen, SectionTitle } from '../components/ui';
import { useTheme } from '../theme/ThemeProvider';

const LINKS = [
  { href: '/alerts', title: 'Warnings', subtitle: 'Deleted sales, low prices, stock short, wastage', icon: 'warning-outline' },
  { href: '/trends', title: 'Trends', subtitle: 'Sales, received, expenses, best and slow sellers', icon: 'stats-chart-outline' },
  { href: '/credit', title: 'Who owes me', subtitle: 'Unpaid and part-paid sales', icon: 'people-outline' },
];

export default function MoreScreen() {
  const router = useRouter();
  const { colors } = useTheme();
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
      <SectionTitle>Reports</SectionTitle>
      {LINKS.map((item) => (
        <Pressable key={item.href} onPress={() => router.push(item.href)}>
          <Card>
            <View style={styles.linkRow}>
              <Ionicons name={item.icon} size={22} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.linkTitle, { color: colors.text }]}>{item.title}</Text>
                <Text style={[styles.linkSub, { color: colors.muted }]}>{item.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </View>
          </Card>
        </Pressable>
      ))}

      <SectionTitle>Account</SectionTitle>
      <Card>
        <Row label="Logged in as" value={user?.username ?? ''} />
        {user?.email ? <Row label="Email" value={user.email} /> : null}
      </Card>

      <SectionTitle>Notifications</SectionTitle>
      <Card>
        <View style={styles.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.switchLabel, { color: colors.text }]}>Evening summary and serious warnings</Text>
            <Text style={[styles.switchSub, { color: colors.muted }]}>
              Sent when the day is closed (or at 9 pm) and when a sale is deleted or sold far below price.
            </Text>
          </View>
          <Switch value={pushOn} onValueChange={togglePush} disabled={busy} trackColor={{ true: colors.primary }} />
        </View>
        {pushOn ? <Button title="Send a test notification" variant="outline" onPress={sendTest} /> : null}
        {message ? <Text style={[styles.message, { color: colors.muted }]}>{message}</Text> : null}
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
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  linkTitle: { fontSize: 16, fontWeight: '700' },
  linkSub: { fontSize: 12, marginTop: 2 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  switchLabel: { fontSize: 15, fontWeight: '600' },
  switchSub: { fontSize: 12, marginTop: 4 },
  message: { marginTop: 10, fontSize: 13 },
});
