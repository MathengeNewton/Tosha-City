import { Redirect, Tabs } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../../lib/auth';
import { colors, Loading } from '../../components/ui';

const icon = (name) =>
  function TabIcon({ color, size }) {
    return <Ionicons name={name} color={color} size={size} />;
  };

export default function TabsLayout() {
  const { user, ready } = useAuth();
  if (!ready) return <Loading />;
  if (!user) return <Redirect href="/login" />;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Today', tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen name="sales" options={{ title: 'Sales', tabBarIcon: icon('cart-outline') }} />
      <Tabs.Screen
        name="stock"
        options={{ title: 'Stock', headerTitle: 'Stock by product', tabBarIcon: icon('cube-outline') }}
      />
      <Tabs.Screen name="expenses" options={{ title: 'Expenses', tabBarIcon: icon('wallet-outline') }} />
      <Tabs.Screen name="settings" options={{ title: 'More', headerTitle: 'More', tabBarIcon: icon('menu-outline') }} />
    </Tabs>
  );
}
