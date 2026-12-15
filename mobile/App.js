import { useEffect, useState } from 'react';
import { ActivityIndicator, SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { supabase } from './src/supabase';
import LoginScreen from './src/LoginScreen';
import AttendanceScreen from './src/AttendanceScreen';
import SummaryScreen from './src/SummaryScreen';
import MyAttendanceScreen from './src/MyAttendanceScreen';

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('mark');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (!data.session) setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (!s) {
        setProfile(null);
        setLoading(false);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    setLoading(true);
    supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single()
      .then(({ data }) => {
        setProfile(data);
        setLoading(false);
      });
  }, [session]);

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#3949ab" />
      </SafeAreaView>
    );
  }

  if (!session) return <LoginScreen />;

  if (profile && profile.role === 'student') {
    return (
      <SafeAreaView style={styles.flex}>
        <StatusBar style="light" />
        <View style={styles.header}>
          <Text style={styles.headerText}>{profile.full_name}</Text>
          <TouchableOpacity onPress={() => supabase.auth.signOut()}>
            <Text style={styles.headerText}>Sign out</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.flex}>
          <MyAttendanceScreen profile={profile} />
        </View>
      </SafeAreaView>
    );
  }

  if (!profile || !['warden', 'admin'].includes(profile.role) || !profile.hostel_id) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.title}>Waiting for approval</Text>
        <Text style={styles.muted}>
          Ask the admin to set your role to warden and assign you a hostel. Admins should also be assigned a
          hostel to use the mobile app, or use the web app.
        </Text>
        <TouchableOpacity style={styles.btn} onPress={() => supabase.auth.signOut()}>
          <Text style={styles.btnText}>Sign out</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.flex}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.headerText}>{profile.full_name}</Text>
        <TouchableOpacity onPress={() => supabase.auth.signOut()}>
          <Text style={styles.headerText}>Sign out</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.flex}>
        {tab === 'mark' ? <AttendanceScreen profile={profile} /> : <SummaryScreen profile={profile} />}
      </View>
      <View style={styles.tabs}>
        {[['mark', 'Mark'], ['summary', 'Summary']].map(([k, label]) => (
          <TouchableOpacity key={k} style={styles.tab} onPress={() => setTab(k)}>
            <Text style={[styles.tabText, tab === k && styles.tabActive]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#f5f6fa' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#f5f6fa' },
  title: { fontSize: 20, fontWeight: '700', marginBottom: 8 },
  muted: { color: '#6b7280', textAlign: 'center', marginBottom: 16 },
  btn: { backgroundColor: '#3949ab', paddingVertical: 10, paddingHorizontal: 20, borderRadius: 8 },
  btnText: { color: '#fff', fontWeight: '600' },
  header: { backgroundColor: '#3949ab', padding: 14, paddingTop: 36, flexDirection: 'row', justifyContent: 'space-between' },
  headerText: { color: '#fff', fontWeight: '600' },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderColor: '#e3e6ee', backgroundColor: '#fff' },
  tab: { flex: 1, alignItems: 'center', padding: 14 },
  tabText: { color: '#6b7280', fontWeight: '600' },
  tabActive: { color: '#3949ab' },
});
