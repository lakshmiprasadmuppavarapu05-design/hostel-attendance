import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { supabase, today } from './supabase';

export default function SummaryScreen({ profile }) {
  const [hours, setHours] = useState({ morning: [], night: [] });
  const [total, setTotal] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    const { data: studs } = await supabase
      .from('students')
      .select('id,name,room_no,roll_no')
      .eq('hostel_id', profile.hostel_id)
      .eq('active', true);
    const ids = (studs || []).map((s) => s.id);
    const map = Object.fromEntries((studs || []).map((s) => [s.id, s]));
    let att = [];
    if (ids.length) {
      const res = await supabase
        .from('attendance')
        .select('student_id,status,session')
        .eq('date', today())
        .in('session', ['morning', 'night'])
        .in('student_id', ids);
      att = res.data || [];
    }
    setTotal(ids.length);
    setHours({
      morning: att.filter((a) => a.session === 'morning').map((a) => ({ ...map[a.student_id], status: a.status })),
      night: att.filter((a) => a.session === 'night').map((a) => ({ ...map[a.student_id], status: a.status })),
    });
    setRefreshing(false);
  }, [profile.hostel_id]);

  useEffect(() => { load(); }, [load]);

  const data = [
    { header: `First study hour (${hours.morning.length}/${total} marked)`, items: hours.morning },
    { header: `Second study hour (${hours.night.length}/${total} marked)`, items: hours.night },
  ];

  return (
    <FlatList
      data={data}
      keyExtractor={(d) => d.header}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
      ListHeaderComponent={
        <View style={styles.top}>
          <Text style={styles.big}>{total}</Text>
          <Text style={styles.muted}>active students today ({today()})</Text>
        </View>
      }
      renderItem={({ item }) => (
        <View style={styles.card}>
          <Text style={styles.h}>{item.header}</Text>
          {item.items.length === 0 && <Text style={styles.muted}>None</Text>}
          {item.items.map((s) => (
            <Text key={s.id} style={styles.line}>
              {s.name} · Room {s.room_no || '-'} · {s.status}
            </Text>
          ))}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  top: { alignItems: 'center', padding: 20 },
  big: { fontSize: 36, fontWeight: '800', color: '#3949ab' },
  muted: { color: '#6b7280' },
  card: { backgroundColor: '#fff', margin: 12, marginTop: 0, padding: 14, borderRadius: 10 },
  h: { fontWeight: '700', marginBottom: 8 },
  line: { paddingVertical: 3 },
});
