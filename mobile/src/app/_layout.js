import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { AuthProvider } from '../lib/auth';

/** Push deep-links — native only (expo-notifications is unavailable on web). */
function NotificationRouterNative() {
  const router = useRouter();
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    const data = response?.notification?.request?.content?.data;
    if (!data?.screen) return;
    if (data.screen === 'alerts') router.navigate('/alerts');
    else if (data.screen === 'today') {
      router.navigate({ pathname: '/', params: data.date ? { date: data.date } : {} });
    }
    Notifications.clearLastNotificationResponseAsync();
  }, [response, router]);

  return null;
}

function NotificationRouter() {
  if (Platform.OS === 'web') return null;
  return <NotificationRouterNative />;
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <NotificationRouter />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="login" />
        <Stack.Screen
          name="reconciliation"
          options={{
            headerShown: true,
            title: 'Stock check',
            headerStyle: { backgroundColor: '#0D47A1' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: '700' },
          }}
        />
        <Stack.Screen name="directory" options={{ headerShown: true }} />
        <Stack.Screen
          name="credit/index"
          options={{
            headerShown: true,
            title: 'Who owes me',
            headerStyle: { backgroundColor: '#0D47A1' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: '700' },
          }}
        />
        <Stack.Screen
          name="credit/[customerId]"
          options={{
            headerShown: true,
            title: 'Clear debt',
            headerStyle: { backgroundColor: '#0D47A1' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: '700' },
          }}
        />
        <Stack.Screen
          name="alerts"
          options={{
            headerShown: true,
            title: 'Warnings',
            headerStyle: { backgroundColor: '#0D47A1' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: '700' },
          }}
        />
        <Stack.Screen
          name="trends"
          options={{
            headerShown: true,
            title: 'Trends',
            headerStyle: { backgroundColor: '#0D47A1' },
            headerTintColor: '#fff',
            headerTitleStyle: { fontWeight: '700' },
          }}
        />
      </Stack>
    </AuthProvider>
  );
}
