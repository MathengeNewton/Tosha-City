import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/auth';
import { Button, Input, Loading } from '../components/ui';
import { useTheme } from '../theme/ThemeProvider';

export default function LoginScreen() {
  const { user, ready, login } = useAuth();
  const { colors, radius } = useTheme();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (!ready) return <Loading />;
  if (user) return <Redirect href="/" />;

  const submit = async () => {
    if (!username.trim() || !password) {
      setError('Enter your username and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(username, password);
    } catch (e) {
      setError(e?.status === 401 ? 'Wrong username or password.' : e?.message ?? 'Could not log in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.primary }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap}>
        <View style={styles.header}>
          <Text style={[styles.brand, { color: colors.onPrimary }]}>ToshaCity</Text>
          <Text style={[styles.subtitle, { color: colors.heroMuted }]}>Owner app</Text>
        </View>
        <View style={[styles.form, { backgroundColor: colors.card, borderRadius: radius.lg }]}>
          <Text style={[styles.label, { color: colors.muted }]}>Username or email</Text>
          <Input
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="username"
            returnKeyType="next"
          />
          <Text style={[styles.label, { color: colors.muted }]}>Password</Text>
          <Input
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          {error ? <Text style={[styles.error, { color: colors.danger }]}>{error}</Text> : null}
          <Button title={busy ? 'Logging in…' : 'Log in'} onPress={submit} disabled={busy} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  wrap: { flex: 1, justifyContent: 'center', padding: 24 },
  header: { alignItems: 'center', marginBottom: 32 },
  brand: { fontSize: 32, fontWeight: '800' },
  subtitle: { fontSize: 16, marginTop: 4 },
  form: { padding: 20, gap: 8 },
  label: { fontSize: 14, marginTop: 4 },
  error: { marginVertical: 4 },
});
