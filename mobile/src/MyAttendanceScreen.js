import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { supabase, today } from './supabase';

const COLORS = { present: '#2e7d32', absent: '#c62828', leave: '#ef8f00' };

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toLocaleDateString('en-CA');
}

export default function MyAttendanceScreen({ profile }) {
  const [student, setStudent] = useState(null);
  const [records, setRecords] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!profile.student_id) return;
    setRefreshing(true);
    const { data: s } = await supabase.from('students').select('*').eq('id', profile.student_id).single();
    setStudent(s);
    const { data: a } = await supabase
      .from('attendance')
      .select('date,session,status,note')
      .eq('student_id', profile.student_id)
      .gte('date', daysAgo(60))
      .order('date', { ascending: false });
    setRecords(a || []);
    setRefreshing(false);
  }, [profile.student_id]);

  useEffect(() => { load(); }, [load]);

  if (!profile.student_id) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Account not linked yet</Text>
        <Text style={styles.muted}>Ask the hostel admin to link your account to your student record.</Text>
      </View>
    );
  }

  const todays = (session) => records.find((r) => r.date === today() && r.session === session);
  const night = records.filter((r) => r.session === 'night');
  const present = night.filter((r) => r.status === 'present').length;
  const pct = night.length ? Math.round((present / night.length) * 100) : 0;

  const TodayBox = ({ label, rec }) => (
    <View style={styles.box}>
      <Text style={[styles.status, { color: rec ? COLORS[rec.status] : '#6b7280' }]}>
        {rec ? rec.status.toUpperCase() : 'NOT MARKED'}
      </Text>
      <Text style={styles.muted}>{label}</Text>
    </View>
  );

  return (
    <FlatList
      data={records}
      keyExtractor={(r, i) => r.date + r.session + i}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.title}>{student?.name}</Text>
          <Text style={styles.muted}>Roll {student?.roll_no} · Room {student?.room_no || '-'}</Text>
          <Text style={styles.section}>Today ({today()})</Text>
          <View style={styles.boxes}>
            <TodayBox label="First study hour" rec={todays('morning')} />
            <TodayBox label="Second study hour" rec={todays('night')} />
          </View>
          <Text style={styles.section}>Last 60 days: {pct}% present (night)</Text>
        </View>
      }
      renderItem={({ item }) => (
        <View style={styles.row}>
          <Text style={styles.flex}>{item.date} · {item.session}</Text>
          <Text style={{ color: COLORS[item.status], fontWeight: '700' }}>{item.status}</Text>
        </View>
      )}
      ListEmptyComponent={<Text style={[styles.muted, { textAlign: 'center' }]}>No attendance recorded yet.</Text>}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  header: { padding: 16 },
  title: { fontSize: 20, fontWeight: '700' },
  muted: { color: '#6b7280' },
  section: { fontWeight: '700', marginTop: 16, marginBottom: 8 },
  boxes: { flexDirection: 'row', gap: 10 },
  box: { flex: 1, backgroundColor: '#fff', borderRadius: 10, padding: 14, alignItems: 'center' },
  status: { fontSize: 16, fontWeight: '800', marginBottom: 4 },
  row: { flexDirection: 'row', backgroundColor: '#fff', marginHorizontal: 12, marginBottom: 6, padding: 12, borderRadius: 8 },
});
