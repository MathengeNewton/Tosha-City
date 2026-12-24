import { Stack } from 'expo-router';
import { useTheme } from '../../theme/ThemeProvider';

export default function CreditLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.primary },
        headerTintColor: colors.onPrimary,
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <Stack.Screen name="[customerId]" options={{ title: 'Unpaid sales' }} />
    </Stack>
  );
}
