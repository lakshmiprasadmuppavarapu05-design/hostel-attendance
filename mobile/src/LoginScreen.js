import { useState } from 'react';
import { Alert, SafeAreaView, StyleSheet, Text, TextInput, TouchableOpacity } from 'react-native';
import { supabase } from './supabase';

export default function LoginScreen() {
  const [signup, setSignup] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    if (signup) {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: name } },
      });
      if (error) Alert.alert('Error', error.message);
      else if (!data.session) Alert.alert('Almost done', 'Check your email to confirm, then log in.');
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) Alert.alert('Error', error.message);
    }
    setBusy(false);
  }

  return (
    <SafeAreaView style={styles.wrap}>
      <Text style={styles.title}>Hostel Attendance</Text>
      {signup && <TextInput style={styles.input} placeholder="Full name" value={name} onChangeText={setName} />}
      <TextInput
        style={styles.input}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput style={styles.input} placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} />
      <TouchableOpacity style={styles.btn} onPress={submit} disabled={busy}>
        <Text style={styles.btnText}>{busy ? 'Please wait...' : signup ? 'Sign up' : 'Log in'}</Text>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => setSignup(!signup)}>
        <Text style={styles.link}>{signup ? 'Have an account? Log in' : 'New warden? Create account'}</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#f5f6fa' },
  title: { fontSize: 24, fontWeight: '700', marginBottom: 20, textAlign: 'center' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e3e6ee', borderRadius: 8, padding: 12, marginBottom: 12 },
  btn: { backgroundColor: '#3949ab', padding: 14, borderRadius: 8, alignItems: 'center', marginBottom: 16 },
  btnText: { color: '#fff', fontWeight: '700' },
  link: { color: '#3949ab', textAlign: 'center' },
});
