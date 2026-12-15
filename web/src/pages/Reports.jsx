import { useEffect, useState } from 'react';
import { supabase, today } from '../supabase';

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toLocaleDateString('en-CA');
}

export default function Reports({ profile }) {
  const isAdmin = profile.role === 'admin';
  const [hostels, setHostels] = useState([]);
  const [hostelId, setHostelId] = useState(isAdmin ? '' : profile.hostel_id || '');
  const [from, setFrom] = useState(daysAgo(30));
  const [to, setTo] = useState(today());
  const [session, setSession] = useState('night');
  const [rows, setRows] = useState([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [absences, setAbsences] = useState([]);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!isAdmin) return;
    supabase.from('hostels').select('*').order('name').then(({ data }) => {
      setHostels(data || []);
      if (data?.length && !hostelId) setHostelId(data[0].id);
    });
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    if (hostelId) run();
    // eslint-disable-next-line
  }, [hostelId, from, to, session]);

  async function run() {
    setMsg('');
    const { data: studs, error: e1 } = await supabase
      .from('students')
      .select('id,roll_no,name,room_no,guardian_phone')
      .eq('hostel_id', hostelId)
      .order('room_no');
    if (e1) return setMsg(e1.message);
    const ids = (studs || []).map((s) => s.id);
    if (!ids.length) { setRows([]); setAbsences([]); return; }

    const { data: att, error: e2 } = await supabase
      .from('attendance')
      .select('student_id,date,status,note')
      .gte('date', from)
      .lte('date', to)
      .eq('session', session)
      .in('student_id', ids)
      .limit(20000);
    if (e2) return setMsg(e2.message);

    const byStudent = {};
    studs.forEach((s) => (byStudent[s.id] = { ...s, present: 0, absent: 0, leave: 0 }));
    const abs = [];
    (att || []).forEach((a) => {
      byStudent[a.student_id][a.status]++;
      if (a.status === 'absent') abs.push({ ...a, student: byStudent[a.student_id] });
    });
    abs.sort((x, y) => (x.date < y.date ? 1 : -1));
    setRows(Object.values(byStudent));
    setAbsences(abs);
  }

  function pct(r) {
    const total = r.present + r.absent + r.leave;
    return total ? Math.round((r.present / total) * 100) : 0;
  }

  const visibleRows = rows.filter((r) =>
    `${r.name} ${r.roll_no} ${r.room_no || ''}`.toLowerCase().includes(studentSearch.toLowerCase())
  );

  function exportCsv() {
    const header = ['roll_no', 'name', 'room_no', 'present', 'absent', 'leave', 'attendance_percent'];
    const lines = rows.map((r) =>
      [r.roll_no, `"${r.name}"`, r.room_no || '', r.present, r.absent, r.leave, pct(r)].join(',')
    );
    const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `attendance_${from}_to_${to}.csv`;
    a.click();
  }

  return (
    <>
      <div className="card">
        <h2>Reports</h2>
        <div className="row">
          {isAdmin && (
            <select value={hostelId} onChange={(e) => setHostelId(e.target.value)}>
              {hostels.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          )}
          <label>From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label>To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <select value={session} onChange={(e) => setSession(e.target.value)}>
            <option value="morning">First study hour</option>
            <option value="night">Second study hour</option>
          </select>
          <input
            placeholder="Search student reports"
            aria-label="Search student reports"
            value={studentSearch}
            onChange={(e) => setStudentSearch(e.target.value)}
          />
          <button onClick={exportCsv} disabled={!rows.length}>Export CSV</button>
        </div>
        {msg && <div className="error">{msg}</div>}
        <table>
          <thead>
            <tr><th>Room</th><th>Roll no</th><th>Name</th><th>Present</th><th>Absent</th><th>Leave</th><th>%</th></tr>
          </thead>
          <tbody>
            {visibleRows.map((r) => (
              <tr key={r.id}>
                <td>{r.room_no}</td><td>{r.roll_no}</td><td>{r.name}</td>
                <td>{r.present}</td><td>{r.absent}</td><td>{r.leave}</td>
                <td style={{ color: pct(r) < 75 ? 'var(--red)' : 'inherit' }}>{pct(r)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Absences in this period ({absences.length})</h3>
        <table>
          <thead><tr><th>Date</th><th>Name</th><th>Room</th><th>Guardian phone</th><th>Note</th></tr></thead>
          <tbody>
            {absences.map((a, i) => (
              <tr key={i}>
                <td>{a.date}</td><td>{a.student.name}</td><td>{a.student.room_no}</td>
                <td>{a.student.guardian_phone}</td><td>{a.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
