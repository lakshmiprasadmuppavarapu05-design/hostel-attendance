import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { supabase, today } from './supabase';

const STATUS = [
  ['present', 'P', '#2e7d32'],
  ['absent', 'A', '#c62828'],
];

export default function AttendanceScreen({ profile }) {
  const [date, setDate] = useState(today());
  const [session, setSession] = useState('night');
  const [students, setStudents] = useState([]);
  const [marks, setMarks] = useState({});
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    load();
    // eslint-disable-next-line
  }, [date, session]);

  async function load() {
    const { data: studs, error } = await supabase
      .from('students')
      .select('*')
      .eq('hostel_id', profile.hostel_id)
      .eq('active', true)
      .order('room_no')
      .order('name');
    if (error) return Alert.alert('Error', error.message);
    setStudents(studs || []);
    const ids = (studs || []).map((s) => s.id);
    if (!ids.length) return setMarks({});
    const { data: att } = await supabase
      .from('attendance')
      .select('student_id,status')
      .eq('date', date)
      .eq('session', session)
      .in('student_id', ids);
    const m = {};
    (att || []).forEach((a) => (m[a.student_id] = a.status));
    setMarks(m);
  }

  function shiftDay(delta) {
    const d = new Date(date + 'T00:00:00');
    d.setDate(d.getDate() + delta);
    const next = d.toLocaleDateString('en-CA');
    if (next <= today()) setDate(next);
  }

  function markAll(status) {
    const m = {};
    students.forEach((s) => (m[s.id] = status));
    setMarks(m);
  }

  async function save() {
    const rows = students
      .filter((s) => marks[s.id])
      .map((s) => ({
        student_id: s.id,
        date,
        session,
        status: marks[s.id],
        marked_by: profile.id,
        updated_at: new Date().toISOString(),
      }));
    if (!rows.length) return Alert.alert('Nothing to save', 'Mark at least one student.');
    setBusy(true);
    const { error } = await supabase.from('attendance').upsert(rows, { onConflict: 'student_id,date,session' });
    setBusy(false);
    if (error) Alert.alert('Error', error.message);
    else Alert.alert('Saved', `${rows.length} records saved.`);
  }

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0 };
    students.forEach((s) => marks[s.id] && c[marks[s.id]]++);
    return c;
  }, [students, marks]);

  const shown = students.filter((s) =>
    (s.name + s.roll_no + (s.room_no || '')).toLowerCase().includes(search.toLowerCase())
  );

  return (
    <View style={styles.flex}>
      <View style={styles.bar}>
        <TouchableOpacity onPress={() => shiftDay(-1)}><Text style={styles.nav}>◀</Text></TouchableOpacity>
        <Text style={styles.date}>{date}</Text>
        <TouchableOpacity onPress={() => shiftDay(1)}><Text style={styles.nav}>▶</Text></TouchableOpacity>
        <TouchableOpacity
          style={styles.sessionBtn}
          onPress={() => setSession(session === 'night' ? 'morning' : 'night')}
        >
          <Text style={styles.sessionText}>{session === 'night' ? 'Second study hour' : 'First study hour'}</Text>
        </TouchableOpacity>
      </View>

      <TextInput style={styles.search} placeholder="Search name, roll no, room" value={search} onChangeText={setSearch} />

      <Text style={styles.counts}>
        Total {students.length} · P {counts.present} · A {counts.absent}
      </Text>

      <FlatList
        data={shown}
        keyExtractor={(s) => s.id}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <View style={styles.flex}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.sub}>Room {item.room_no || '-'} · {item.roll_no}</Text>
            </View>
            {STATUS.map(([key, label, color]) => (
              <TouchableOpacity
                key={key}
                style={[styles.chip, marks[item.id] === key && { backgroundColor: color, borderColor: color }]}
                onPress={() => setMarks((m) => ({ ...m, [item.id]: key }))}
              >
                <Text style={[styles.chipText, marks[item.id] === key && { color: '#fff' }]}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        ListEmptyComponent={<Text style={styles.empty}>No students found.</Text>}
      />

      <View style={styles.footer}>
        <TouchableOpacity style={[styles.btn, styles.btnSecondary]} onPress={() => markAll('present')}>
          <Text style={styles.btnSecondaryText}>All present</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.btn} onPress={save} disabled={busy}>
          <Text style={styles.btnText}>{busy ? 'Saving...' : 'Save'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 10, gap: 14 },
  nav: { fontSize: 20, color: '#3949ab', paddingHorizontal: 8 },
  date: { fontSize: 16, fontWeight: '700' },
  sessionBtn: { backgroundColor: '#e8eaf6', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 14 },
  sessionText: { color: '#3949ab', fontWeight: '600' },
  search: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e3e6ee', borderRadius: 8, padding: 10, marginHorizontal: 12 },
  counts: { textAlign: 'center', color: '#6b7280', marginVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', marginHorizontal: 12, marginBottom: 6, padding: 10, borderRadius: 8, gap: 6 },
  name: { fontWeight: '600' },
  sub: { color: '#6b7280', fontSize: 12 },
  chip: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: '#cfd3e0', alignItems: 'center', justifyContent: 'center' },
  chipText: { fontWeight: '700', color: '#374151' },
  empty: { textAlign: 'center', color: '#6b7280', marginTop: 30 },
  footer: { flexDirection: 'row', gap: 10, padding: 12, backgroundColor: '#fff', borderTopWidth: 1, borderColor: '#e3e6ee' },
  btn: { flex: 1, backgroundColor: '#3949ab', padding: 14, borderRadius: 8, alignItems: 'center' },
  btnText: { color: '#fff', fontWeight: '700' },
  btnSecondary: { backgroundColor: '#e8eaf6' },
  btnSecondaryText: { color: '#3949ab', fontWeight: '700' },
});
