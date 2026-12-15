import { Suspense, lazy, useEffect, useState } from 'react';
import { supabase } from './supabase';

const Login = lazy(() => import('./pages/Login.jsx'));
const Attendance = lazy(() => import('./pages/Attendance.jsx'));
const Students = lazy(() => import('./pages/Students.jsx'));
const Reports = lazy(() => import('./pages/Reports.jsx'));
const Hostels = lazy(() => import('./pages/Hostels.jsx'));
const Users = lazy(() => import('./pages/Users.jsx'));
const MyAttendance = lazy(() => import('./pages/MyAttendance.jsx'));

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState('');
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('attendance');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession((current) => current?.access_token === data.session?.access_token ? current : data.session);
      if (!data.session) setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession((current) => current?.access_token === s?.access_token ? current : s);
      if (!s) { setProfile(null); setLoading(false); }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    setLoading(true);
    setProfileError('');
    supabase
      .from('profiles')
      .select('id,full_name,role,hostel_id,student_id')
      .eq('id', session.user.id)
      .single()
      .then(({ data, error }) => {
        setProfile(data);
        if (error) setProfileError(error.message);
        else if (!data) setProfileError('No profile was found for this login.');
        setLoading(false);
      })
      .catch((error) => {
        setProfile(null);
        setProfileError(error.message || 'Could not load your profile.');
        setLoading(false);
      });
  }, [session]);

  if (loading) return <div className="container">Loading...</div>;
  if (!session) return <Suspense fallback={<div className="container">Loading...</div>}><Login /></Suspense>;

  if (profileError) {
    return (
      <div className="center card">
        <h2>Could not load your account</h2>
        <p className="error">{profileError}</p>
        <p className="muted">
          Run <code>supabase/migration_profile_permissions.sql</code> in the Supabase SQL Editor to grant
          the signed-in app access required by its row security policies. If you then see "Waiting for
          approval," run <code>supabase/migration_admin_email.sql</code> after setting the admin email there.
        </p>
        <button onClick={() => window.location.reload()}>Retry</button>{' '}
        <button className="secondary" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
    );
  }

  if (profile?.role === 'pending') {
    return (
      <div className="center card">
        <h2>Waiting for approval</h2>
        <p className="muted">
          Your account ({session.user.email}) has been created. Ask the hostel admin to give you your role
          (warden or student) and link your details.
        </p>
        <button onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
    );
  }

  if (profile.role === 'student') {
    return (
      <>
        <div className="topbar">
          <div className="brand-lockup">
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="m3 10 9-7 9 7v10H3z" />
                <path d="M9 20v-6h6v6" />
              </svg>
            </span>
            <strong>Hostel Attendance</strong>
          </div>
          <div className="profile-menu">
            <span className="profile-name">{profile.full_name}</span>
            <span className="profile-avatar" aria-hidden="true">{profile.full_name?.trim()?.[0]?.toUpperCase() || 'S'}</span>
            <button className="signout-button" onClick={() => supabase.auth.signOut()}>Sign out</button>
          </div>
        </div>
        <div className="container">
          <Suspense fallback={<div className="card">Loading attendance...</div>}>
            <MyAttendance profile={profile} />
          </Suspense>
        </div>
      </>
    );
  }

  const isAdmin = profile.role === 'admin';
  const tabs = [
    ['attendance', 'Dashboard'],
    ['students', 'Students'],
    ['reports', 'Reports'],
    ...(isAdmin ? [['hostels', 'Hostels'], ['users', 'Users']] : []),
  ];

  return (
    <>
      <div className="topbar">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="m3 10 9-7 9 7v10H3z" />
              <path d="M9 20v-6h6v6" />
            </svg>
          </span>
          <strong>Hostel Attendance</strong>
        </div>
        <nav aria-label="Main navigation">
          {tabs.map(([key, label]) => (
            <button key={key} className={'tab' + (tab === key ? ' active' : '')} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </nav>
        <div className="profile-menu">
          <span className="profile-name">{profile.full_name}</span>
          <span className="profile-avatar" aria-hidden="true">{profile.full_name?.trim()?.[0]?.toUpperCase() || 'W'}</span>
          <button className="signout-button" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </div>
      <div className="container">
        <Suspense fallback={<div className="card">Loading section...</div>}>
          {tab === 'attendance' && <Attendance profile={profile} />}
          {tab === 'students' && <Students profile={profile} />}
          {tab === 'reports' && <Reports profile={profile} />}
          {tab === 'hostels' && isAdmin && <Hostels />}
          {tab === 'users' && isAdmin && <Users profile={profile} />}
        </Suspense>
      </div>
    </>
  );
}
