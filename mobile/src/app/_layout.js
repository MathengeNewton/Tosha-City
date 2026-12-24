import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { AuthProvider } from '../lib/auth';
import { Loading } from '../components/ui';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';

function NativeNotificationRouter() {
  const router = useRouter();
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    const data = response?.notification?.request?.content?.data;
    if (!data?.screen) return;
    if (data.screen === 'alerts') router.navigate('/alerts');
    else if (data.screen === 'stock') router.navigate('/stock');
    else if (data.screen === 'today') router.navigate({ pathname: '/', params: data.date ? { date: data.date } : {} });
    Notifications.clearLastNotificationResponseAsync();
  }, [response, router]);

  return null;
}

function NotificationRouter() {
  return Platform.OS === 'web' ? null : <NativeNotificationRouter />;
}

function RootStack() {
  const { colors, ready } = useTheme();
  if (!ready) return <Loading />;
  const header = {
    headerShown: true,
    headerStyle: { backgroundColor: colors.primary },
    headerTintColor: colors.onPrimary,
    headerTitleStyle: { fontWeight: '700' },
  };

  return (
    <>
      <StatusBar style="light" />
      <NotificationRouter />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="login" />
        <Stack.Screen name="reconciliation" options={{ ...header, title: 'Stock check' }} />
        <Stack.Screen name="more" options={{ ...header, title: 'More' }} />
        <Stack.Screen name="credit" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <RootStack />
      </AuthProvider>
    </ThemeProvider>
  );
}
