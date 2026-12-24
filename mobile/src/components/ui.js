import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { lightColors } from '../theme/tokens';

/** Kept for older imports; prefer useTheme() so screens update when the theme changes. */
export const colors = lightColors;

export function Screen({ children, refreshing, onRefresh }) {
  const { colors: theme } = useTheme();
  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: theme.bg }]}
      contentContainerStyle={styles.screenContent}
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} colors={[theme.primary]} tintColor={theme.primary} />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }) {
  const { colors: theme, radius, isDark } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.card,
          borderColor: theme.border,
          borderRadius: radius.md,
          shadowColor: isDark ? '#000000' : theme.text,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionTitle({ children, right }) {
  const { colors: theme } = useTheme();
  return (
    <View style={styles.sectionRow}>
      <Text style={[styles.sectionTitle, { color: theme.muted }]}>{children}</Text>
      {right}
    </View>
  );
}

export function Row({ label, value, valueColor, bold, sub }) {
  const { colors: theme } = useTheme();
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.rowLabel, { color: theme.text }, bold && styles.bold]}>{label}</Text>
        {sub ? <Text style={[styles.rowSub, { color: theme.muted }]}>{sub}</Text> : null}
      </View>
      <Text style={[styles.rowValue, { color: valueColor ?? theme.text }, bold && styles.bold]}>{value}</Text>
    </View>
  );
}

export function Divider() {
  const { colors: theme } = useTheme();
  return <View style={[styles.divider, { backgroundColor: theme.border }]} />;
}

export function Badge({ label, color }) {
  return (
    <View style={[styles.badge, { backgroundColor: `${color}1A`, borderColor: `${color}55` }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

export function Loading() {
  const { colors: theme } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: theme.bg }]}>
      <ActivityIndicator size="large" color={theme.primary} />
    </View>
  );
}

export function ErrorBox({ message, onRetry }) {
  const { colors: theme } = useTheme();
  return (
    <Card style={{ borderColor: theme.danger }}>
      <Text style={{ color: theme.danger, marginBottom: onRetry ? 12 : 0 }}>{message}</Text>
      {onRetry ? <Button title="Try again" onPress={onRetry} variant="outline" /> : null}
    </Card>
  );
}

export function Empty({ children }) {
  const { colors: theme } = useTheme();
  return (
    <Card>
      <Text style={{ color: theme.muted, textAlign: 'center' }}>{children}</Text>
    </Card>
  );
}

export function Button({ title, onPress, variant = 'primary', disabled }) {
  const { colors: theme, radius } = useTheme();
  const outline = variant === 'outline';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { borderRadius: radius.sm },
        outline
          ? { borderWidth: 1, borderColor: theme.primary, backgroundColor: theme.card }
          : { backgroundColor: theme.primary },
        (pressed || disabled) && { opacity: 0.6 },
      ]}
    >
      <Text style={[styles.buttonText, { color: outline ? theme.primary : theme.onPrimary }]}>{title}</Text>
    </Pressable>
  );
}

export function Input({ style, ...props }) {
  const { colors: theme, radius } = useTheme();
  return (
    <TextInput
      placeholderTextColor={theme.muted}
      style={[
        styles.input,
        {
          borderColor: theme.border,
          borderRadius: radius.sm,
          color: theme.text,
          backgroundColor: theme.elevated,
        },
        style,
      ]}
      {...props}
    />
  );
}

export function Segmented({ options, value, onChange }) {
  const { colors: theme, radius } = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: theme.selected, borderRadius: radius.sm }]}>
      {options.map((o) => {
        const active = value === o.value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.segment, { borderRadius: radius.sm - 2 }, active && { backgroundColor: theme.card }]}
          >
            <Text style={[styles.segmentText, { color: active ? theme.primary : theme.muted }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function MoneyHero({ label, value, sub, children, valueColor }) {
  const { colors: theme } = useTheme();
  return (
    <Card style={{ backgroundColor: theme.primary, borderColor: theme.primary }}>
      <Text style={[styles.heroLabel, { color: theme.heroMuted }]}>{label}</Text>
      <Text style={[styles.heroValue, { color: valueColor ?? theme.onPrimary }]}>{value}</Text>
      {sub ? <Text style={[styles.heroSub, { color: theme.heroSoft }]}>{sub}</Text> : null}
      {children}
    </Card>
  );
}

/** Simple vertical bar chart built from Views; `series` is [{ key, color, label }]. */
export function BarChart({ data, series, height = 140, labelEvery = 5 }) {
  const { colors: theme } = useTheme();
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0)));
  return (
    <View>
      <View style={[styles.chart, { height }]}>
        {data.map((d, i) => (
          <View key={d.date ?? i} style={styles.chartGroup}>
            {series.map((s) => (
              <View
                key={s.key}
                style={{
                  flex: 1,
                  height: Math.max(1, ((Number(d[s.key]) || 0) / max) * height),
                  backgroundColor: s.color,
                  marginHorizontal: 0.5,
                  borderTopLeftRadius: 2,
                  borderTopRightRadius: 2,
                }}
              />
            ))}
          </View>
        ))}
      </View>
      <View style={styles.chartAxis}>
        {data.map((d, i) => (
          <Text key={d.date ?? i} style={[styles.chartLabel, { color: theme.muted }]} numberOfLines={1}>
            {i % labelEvery === 0 || i === data.length - 1 ? d.date?.slice(8) : ''}
          </Text>
        ))}
      </View>
      <View style={styles.legend}>
        {series.map((s) => (
          <View key={s.key} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: s.color }]} />
            <Text style={[styles.legendText, { color: theme.muted }]}>{s.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  screenContent: { padding: 16, paddingBottom: 32, gap: 12 },
  card: {
    padding: 16,
    borderWidth: 1,
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  sectionTitle: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 12 },
  rowLabel: { fontSize: 15 },
  rowSub: { fontSize: 12, marginTop: 2 },
  rowValue: { fontSize: 15, fontVariant: ['tabular-nums'] },
  bold: { fontWeight: '700' },
  divider: { height: 1, marginVertical: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1, alignSelf: 'flex-start' },
  badgeText: { fontSize: 11, fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  button: { paddingVertical: 14, alignItems: 'center', minHeight: 48 },
  buttonText: { fontWeight: '600', fontSize: 16 },
  input: {
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 48,
  },
  segmented: { flexDirection: 'row', padding: 3 },
  segment: { flex: 1, paddingVertical: 8, alignItems: 'center' },
  segmentText: { fontWeight: '600' },
  heroLabel: { fontSize: 14 },
  heroValue: { fontSize: 36, fontWeight: '800', marginVertical: 4, fontVariant: ['tabular-nums'] },
  heroSub: { fontSize: 12 },
  chart: { flexDirection: 'row', alignItems: 'flex-end' },
  chartGroup: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', marginHorizontal: 1 },
  chartAxis: { flexDirection: 'row', marginTop: 4 },
  chartLabel: { flex: 1, fontSize: 9, textAlign: 'center' },
  legend: { flexDirection: 'row', gap: 16, marginTop: 8, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 2 },
  legendText: { fontSize: 12 },
});
