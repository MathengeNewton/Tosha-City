import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { addDaysYmd, prettyDay, todayYmd } from '../lib/format';
import { useTheme } from '../theme/ThemeProvider';

export function DateBar({ date, onChange }) {
  const { colors, radius } = useTheme();
  const isToday = date >= todayYmd();
  return (
    <View
      style={[
        styles.dateBar,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          borderRadius: radius.md,
          shadowColor: colors.text,
        },
      ]}
    >
      <Pressable hitSlop={12} onPress={() => onChange(addDaysYmd(date, -1))} style={styles.dateBtn}>
        <Ionicons name="chevron-back" size={22} color={colors.primary} />
      </Pressable>
      <Pressable onPress={() => onChange(todayYmd())}>
        <Text style={[styles.dateText, { color: colors.text }]}>{prettyDay(date)}</Text>
        <Text style={[styles.dateSub, { color: colors.muted }]}>{date}</Text>
      </Pressable>
      <Pressable
        hitSlop={12}
        disabled={isToday}
        onPress={() => onChange(addDaysYmd(date, 1))}
        style={[styles.dateBtn, isToday && { opacity: 0.3 }]}
      >
        <Ionicons name="chevron-forward" size={22} color={colors.primary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderWidth: 1,
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  dateBtn: { padding: 8 },
  dateText: { fontSize: 17, fontWeight: '700', textAlign: 'center' },
  dateSub: { fontSize: 12, textAlign: 'center' },
});
