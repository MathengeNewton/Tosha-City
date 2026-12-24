import { Pressable, View } from 'react-native';
import { Redirect, Tabs, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../../lib/auth';
import { Loading } from '../../components/ui';
import { useTheme } from '../../theme/ThemeProvider';

const icon = (name) =>
  function TabIcon({ color, size }) {
    return <Ionicons name={name} color={color} size={size} />;
  };

function HeaderActions() {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 8 }}>
      <Pressable hitSlop={10} onPress={() => router.push('/alerts')} style={{ padding: 6 }}>
        <Ionicons name="notifications-outline" size={22} color={colors.onPrimary} />
      </Pressable>
      <Pressable hitSlop={10} onPress={() => router.push('/settings')} style={{ padding: 6 }}>
        <Ionicons name="person-circle-outline" size={24} color={colors.onPrimary} />
      </Pressable>
    </View>
  );
}

export default function TabsLayout() {
  const { user, ready } = useAuth();
  const { colors } = useTheme();
  if (!ready) return <Loading />;
  if (!user) return <Redirect href="/login" />;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.onPrimary,
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
        tabBarLabelStyle: { fontSize: 10 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Today', tabBarIcon: icon('home-outline'), headerRight: () => <HeaderActions /> }}
      />
      <Tabs.Screen name="sales" options={{ title: 'Sales', tabBarIcon: icon('receipt-outline') }} />
      <Tabs.Screen name="expenses" options={{ title: 'Expenses', tabBarIcon: icon('wallet-outline') }} />
      <Tabs.Screen name="stock" options={{ title: 'Stock', headerTitle: 'Stock check', tabBarIcon: icon('cube-outline') }} />
      <Tabs.Screen name="alerts" options={{ title: 'Warnings', tabBarIcon: icon('warning-outline') }} />
      <Tabs.Screen name="trends" options={{ title: 'Trends', tabBarIcon: icon('stats-chart-outline') }} />
      <Tabs.Screen name="credit" options={{ title: 'Owed', headerTitle: 'Who owes me', tabBarIcon: icon('people-outline') }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: icon('settings-outline') }} />
    </Tabs>
  );
}
