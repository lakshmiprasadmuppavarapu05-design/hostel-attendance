import { useEffect, useState } from 'react';
import { supabase, today } from '../supabase';

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toLocaleDateString('en-CA');
}

export default function MyAttendance({ profile }) {
  const [student, setStudent] = useState(null);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!profile.student_id) { setLoading(false); return; }
    (async () => {
      const { data: s, error: e1 } = await supabase
        .from('students').select('*').eq('id', profile.student_id).single();
      if (e1) { setError(e1.message); setLoading(false); return; }
      setStudent(s);
      const { data: a, error: e2 } = await supabase
        .from('attendance')
        .select('date,session,status,note')
        .eq('student_id', profile.student_id)
        .gte('date', daysAgo(60))
        .order('date', { ascending: false });
      if (e2) setError(e2.message);
      setRecords(a || []);
      setLoading(false);
    })();
  }, [profile.student_id]);

  if (loading) return <div className="card">Loading...</div>;

  if (!profile.student_id) {
    return (
      <div className="card">
        <h2>Account not linked yet</h2>
        <p className="muted">Ask the hostel admin to link your account to your student record.</p>
      </div>
    );
  }

  const todays = (session) => records.find((r) => r.date === today() && r.session === session);
  const nightCounts = { present: 0, absent: 0, leave: 0 };
  records.filter((r) => r.session === 'night').forEach((r) => nightCounts[r.status]++);
  const total = nightCounts.present + nightCounts.absent + nightCounts.leave;
  const pct = total ? Math.round((nightCounts.present / total) * 100) : 0;

  const Today = ({ label, rec }) => (
    <div className="stat">
      <b>
        {rec ? <span className={'badge ' + rec.status}>{rec.status}</span> : <span className="muted">Not marked</span>}
      </b>
      {label}
    </div>
  );

  return (
    <>
      <div className="card">
        <h2>{student?.name}</h2>
        <p className="muted">Roll no {student?.roll_no} · Room {student?.room_no || '-'}</p>
        <h3>Today ({today()})</h3>
        <div className="stats">
          <Today label="First study hour" rec={todays('morning')} />
          <Today label="Second study hour" rec={todays('night')} />
        </div>
      </div>

      <div className="card">
        <h3>Last 60 days (night roll call)</h3>
        <div className="stats">
          <div className="stat"><b>{nightCounts.present}</b>Present</div>
          <div className="stat"><b>{nightCounts.absent}</b>Absent</div>
          <div className="stat"><b>{nightCounts.leave}</b>Leave</div>
          <div className="stat"><b style={{ color: pct < 75 ? 'var(--red)' : 'inherit' }}>{pct}%</b>Attendance</div>
        </div>
        {error && <div className="error">{error}</div>}
        <table>
          <thead><tr><th>Date</th><th>Session</th><th>Status</th><th>Note</th></tr></thead>
          <tbody>
            {records.map((r, i) => (
              <tr key={i}>
                <td>{r.date}</td>
                <td>{r.session}</td>
                <td><span className={'badge ' + r.status}>{r.status}</span></td>
                <td>{r.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!records.length && <p className="muted">No attendance recorded yet.</p>}
      </div>
    </>
  );
}
