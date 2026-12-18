import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { addDaysYmd, prettyDay, todayYmd } from '../lib/format';
import { colors } from './ui';

export function DateBar({ date, onChange }) {
  const isToday = date >= todayYmd();
  return (
    <View style={styles.dateBar}>
      <Pressable hitSlop={12} onPress={() => onChange(addDaysYmd(date, -1))} style={styles.dateBtn}>
        <Ionicons name="chevron-back" size={22} color={colors.primary} />
      </Pressable>
      <Pressable onPress={() => onChange(todayYmd())}>
        <Text style={styles.dateText}>{prettyDay(date)}</Text>
        <Text style={styles.dateSub}>{date}</Text>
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
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  dateBtn: { padding: 8 },
  dateText: { fontSize: 17, fontWeight: '700', textAlign: 'center', color: colors.text },
  dateSub: { fontSize: 12, color: colors.muted, textAlign: 'center' },
});
