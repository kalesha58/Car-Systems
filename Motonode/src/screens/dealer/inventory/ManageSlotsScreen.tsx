import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from 'react-native-vector-icons/Feather';
import { ChromeHeader } from '@components/common';
import { DealerStackRoutes } from '@constants/routes';
import { useColors } from '@hooks/useColors';
import type { DealerStackParamList } from '@navigation/DealerNavigator';
import { getDealerServiceSlots, updateDealerServiceSlot } from '@services/dealer.service';
import type { IServiceSlot } from '@app-types/service';
import { getApiErrorMessage } from '@utils/apiHelpers';
import { formatSlotTime, toLocalDateString } from '@utils/bookingMappers';
import { lightHaptic, successHaptic } from '@utils/haptics';

type Props = NativeStackScreenProps<DealerStackParamList, typeof DealerStackRoutes.ManageSlots>;

const DAYS_SHOWN = 14;

function buildDays(): Array<{ value: string; weekday: string; day: string }> {
  return Array.from({ length: DAYS_SHOWN }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return {
      value: toLocalDateString(d),
      weekday: i === 0 ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short' }),
      day: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
    };
  });
}

/**
 * Dealer view of one service's time slots, day by day. Slots are created by the server from the
 * dealer's working hours; here the dealer can see bookings per slot and block / unblock slots.
 */
export function ManageSlotsScreen({ route, navigation }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { serviceId, serviceName } = route.params;
  const days = useMemo(buildDays, []);
  const [date, setDate] = useState(days[0].value);
  const [slots, setSlots] = useState<IServiceSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(
    async (opts?: { refreshing?: boolean }) => {
      if (opts?.refreshing) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        setSlots(await getDealerServiceSlots(serviceId, date));
      } catch (err) {
        setError(getApiErrorMessage(err, 'Failed to load time slots'));
        setSlots([]);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [serviceId, date],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const toggleBlocked = async (slot: IServiceSlot) => {
    lightHaptic();
    setSavingId(slot.id);
    try {
      const updated = await updateDealerServiceSlot(serviceId, slot.id, {
        blocked: !slot.blockedByDealer,
      });
      setSlots((prev) => prev.map((s) => (s.id === slot.id ? updated : s)));
      successHaptic();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update slot'));
    } finally {
      setSavingId(null);
    }
  };

  const bookedTotal = slots.reduce((sum, s) => sum + s.currentBookings, 0);
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ChromeHeader style={styles.header} contentPad={8}>
        <Pressable style={styles.headerSide} onPress={() => navigation.goBack()} accessibilityLabel="Back">
          <Feather name="chevron-left" size={24} color={colors.headerForeground} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.headerForeground }]}>Time Slots</Text>
          {serviceName ? (
            <Text style={[styles.headerSub, { color: colors.headerForeground }]} numberOfLines={1}>
              {serviceName}
            </Text>
          ) : null}
        </View>
        <View style={styles.headerSide} />
      </ChromeHeader>

      <View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dayRow}
        >
          {days.map((d) => {
            const selected = d.value === date;
            return (
              <Pressable
                key={d.value}
                onPress={() => {
                  lightHaptic();
                  setDate(d.value);
                }}
                style={[
                  styles.dayChip,
                  {
                    backgroundColor: selected ? '#E60012' : colors.card,
                    borderColor: selected ? '#E60012' : colors.border,
                  },
                ]}
              >
                <Text style={[styles.dayWeekday, { color: selected ? '#fff' : colors.textSecondary }]}>
                  {d.weekday}
                </Text>
                <Text style={[styles.dayDate, { color: selected ? '#fff' : colors.textPrimary }]}>
                  {d.day}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {error ? (
        <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
      ) : null}

      {loading ? (
        <ActivityIndicator style={styles.loader} color={colors.primary} />
      ) : (
        <FlatList
          data={slots}
          keyExtractor={(s) => s.id}
          contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 24 }]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load({ refreshing: true })} />}
          ListHeaderComponent={
            slots.length > 0 ? (
              <Text style={[styles.summary, { color: colors.textSecondary }]}>
                {slots.length} slots · {bookedTotal} booked. Blocked slots stop new bookings; existing
                bookings stay.
              </Text>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="moon" size={28} color={colors.textTertiary} />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No slots on this day</Text>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                This isn't one of your working days, or your working hours are shorter than one slot.
                Update working days and hours in Business Registration.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const blocked = Boolean(item.blockedByDealer);
            const full = item.currentBookings >= item.maxBookings;
            const status = blocked ? 'Blocked' : full ? 'Full' : 'Open';
            const statusColor = blocked ? colors.textTertiary : full ? '#F59E0B' : '#10B981';
            return (
              <View
                style={[
                  styles.slotRow,
                  { backgroundColor: colors.card, borderColor: colors.border, opacity: blocked ? 0.7 : 1 },
                ]}
              >
                <View style={styles.slotInfo}>
                  <Text style={[styles.slotTime, { color: colors.textPrimary }]}>
                    {formatSlotTime(item.startTime)} – {formatSlotTime(item.endTime)}
                  </Text>
                  <Text style={[styles.slotMeta, { color: colors.textSecondary }]}>
                    {item.currentBookings}/{item.maxBookings} booked ·{' '}
                    <Text style={{ color: statusColor }}>{status}</Text>
                  </Text>
                </View>
                <Pressable
                  onPress={() => toggleBlocked(item)}
                  disabled={savingId === item.id}
                  style={[
                    styles.blockBtn,
                    { borderColor: blocked ? '#10B981' : colors.border },
                  ]}
                >
                  {savingId === item.id ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Text style={[styles.blockBtnText, { color: blocked ? '#10B981' : colors.textPrimary }]}>
                      {blocked ? 'Unblock' : 'Block'}
                    </Text>
                  )}
                </Pressable>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 8 },
  headerSide: { width: 48, alignItems: 'flex-start' },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 15, fontFamily: 'Inter_700Bold' },
  headerSub: { fontSize: 11, opacity: 0.8, marginTop: 2 },
  dayRow: { gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  dayChip: {
    width: 64,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  dayWeekday: { fontSize: 11, fontFamily: 'Inter_600SemiBold' },
  dayDate: { fontSize: 13, fontFamily: 'Inter_700Bold', marginTop: 2 },
  errorText: { fontSize: 12, paddingHorizontal: 16, marginBottom: 8 },
  loader: { marginTop: 40 },
  list: { paddingHorizontal: 16, gap: 8 },
  summary: { fontSize: 12, lineHeight: 18, marginBottom: 4 },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 12,
  },
  slotInfo: { flex: 1 },
  slotTime: { fontSize: 14, fontFamily: 'Inter_700Bold' },
  slotMeta: { fontSize: 12, marginTop: 3 },
  blockBtn: {
    minWidth: 84,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  blockBtnText: { fontSize: 12, fontFamily: 'Inter_700Bold' },
  empty: { alignItems: 'center', paddingTop: 48, paddingHorizontal: 24, gap: 8 },
  emptyTitle: { fontSize: 15, fontFamily: 'Inter_700Bold' },
  emptyText: { fontSize: 12, lineHeight: 18, textAlign: 'center' },
});
