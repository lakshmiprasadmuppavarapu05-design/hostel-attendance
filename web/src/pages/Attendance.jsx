import { useEffect, useMemo, useState } from 'react';
import { supabase, today } from '../supabase';

const STATUSES = ['present', 'absent', 'leave'];

export default function Attendance({ profile }) {
  const isAdmin = profile.role === 'admin';
  const [hostels, setHostels] = useState([]);
  const [hostelId, setHostelId] = useState(isAdmin ? '' : profile.hostel_id || '');
  const [date, setDate] = useState(today());
  const [session, setSession] = useState('night');
  const [students, setStudents] = useState([]);
  const [marks, setMarks] = useState({}); // student_id -> { status, note }
  const [hourCounts, setHourCounts] = useState({ morning: 0, night: 0 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('room_no');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!isAdmin) return;
    supabase
      .from('hostels')
      .select('*')
      .order('name')
      .then(({ data }) => {
        setHostels(data || []);
        if (data?.length && !hostelId) setHostelId(data[0].id);
      });
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    if (!hostelId) { setStudents([]); return; }
    load();
    // eslint-disable-next-line
  }, [hostelId, date, session]);

  async function load() {
    setMsg({ type: '', text: '' });
    const { data: studs, error } = await supabase
      .from('students')
      .select('*')
      .eq('hostel_id', hostelId)
      .eq('active', true)
      .order('room_no')
      .order('name');
    if (error) return setMsg({ type: 'error', text: error.message });
    setStudents(studs || []);

    const ids = (studs || []).map((s) => s.id);
    if (!ids.length) { setMarks({}); setHourCounts({ morning: 0, night: 0 }); return; }
    const { data: att } = await supabase
      .from('attendance')
      .select('student_id,status,note')
      .eq('date', date)
      .eq('session', session)
      .in('student_id', ids);
    const m = {};
    (att || []).forEach((a) => (m[a.student_id] = { status: a.status, note: a.note || '' }));
    setMarks(m);
    const { data: dayAttendance } = await supabase
      .from('attendance')
      .select('student_id,session')
      .eq('date', date)
      .in('session', ['morning', 'night'])
      .in('student_id', ids);
    const hours = { morning: 0, night: 0 };
    (dayAttendance || []).forEach((a) => { hours[a.session]++; });
    setHourCounts(hours);
  }

  function setStatus(id, status) {
    setMarks((m) => ({ ...m, [id]: { note: '', ...m[id], status } }));
  }
  function setNote(id, note) {
    setMarks((m) => ({ ...m, [id]: { status: 'present', ...m[id], note } }));
  }
  function markAll(status) {
    const m = {};
    students.forEach((s) => (m[s.id] = { note: marks[s.id]?.note || '', status }));
    setMarks(m);
  }

  async function save() {
    const rows = students
      .filter((s) => marks[s.id]?.status)
      .map((s) => ({
        student_id: s.id,
        date,
        session,
        status: marks[s.id].status,
        note: marks[s.id].note || null,
        marked_by: profile.id,
        updated_at: new Date().toISOString(),
      }));
    if (!rows.length) return setMsg({ type: 'error', text: 'Nothing marked yet.' });
    setBusy(true);
    const { error } = await supabase.from('attendance').upsert(rows, { onConflict: 'student_id,date,session' });
    setBusy(false);
    if (!error) await load();
    setMsg(error ? { type: 'error', text: error.message } : { type: 'ok', text: `Saved ${rows.length} records.` });
  }

  const counts = useMemo(() => {
    const c = { present: 0, absent: 0, leave: 0, pending: 0 };
    students.forEach((s) => {
      const st = marks[s.id]?.status;
      if (st === 'present' || st === 'absent' || st === 'leave') c[st]++;
      else c.pending++;
    });
    return c;
  }, [students, marks]);

  const shown = students
    .filter((s) =>
      (s.name + s.roll_no + (s.room_no || '')).toLowerCase().includes(search.toLowerCase())
    )
    .filter((s) => statusFilter === 'all' || (statusFilter === 'pending' ? !marks[s.id]?.status : marks[s.id]?.status === statusFilter))
    .slice()
    .sort((a, b) => {
      const primary = (a[sortBy] || '').localeCompare(b[sortBy] || '', undefined, { numeric: true, sensitivity: 'base' });
      return primary || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
  const selectedHostel = hostels.find((h) => h.id === hostelId);
  const rooms = shown.reduce((groups, student) => {
    const room = student.room_no || 'Unassigned room';
    groups[room] = groups[room] || [];
    groups[room].push(student);
    return groups;
  }, {});
  const markedCount = counts.present + counts.absent + counts.leave;
  const completion = students.length ? Math.round((markedCount / students.length) * 100) : 0;

  return (
    <div className="attendance-page">
      <section className="page-heading">
        <div>
          <p className="eyebrow">{isAdmin && selectedHostel ? selectedHostel.name : 'Hostel attendance'} · {session === 'night' ? 'Evening check-in' : 'Morning check-in'}</p>
          <h1>Tonight’s roll call</h1>
          <p className="muted">Mark each resident as present or absent for this session.</p>
        </div>
        <div className="heading-actions">
          <button className="button-outline" onClick={() => markAll('present')} disabled={!students.length}>Mark all present</button>
          <button onClick={save} disabled={busy || !students.length}>{busy ? 'Saving...' : 'Submit roll call'}</button>
        </div>
      </section>

      <section className="attendance-controls card">
        {isAdmin && (
          <label className="field"><span>Hostel</span><select value={hostelId} onChange={(e) => setHostelId(e.target.value)}>
            {hostels.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </select></label>
        )}
        <label className="field"><span>Date</span><input type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="field"><span>Check-in session</span><select value={session} onChange={(e) => setSession(e.target.value)}>
          <option value="morning">First study hour</option>
          <option value="night">Second study hour</option>
        </select></label>
      </section>

      {!hostelId && <p className="empty-state">No hostel assigned or created yet.</p>}

      <section className="stats">
        <div className="stat stat-present"><span>Present</span><b>{counts.present}</b><small>{students.length ? Math.round((counts.present / students.length) * 100) : 0}% of residents</small><div className="stat-track"><i style={{ width: `${students.length ? (counts.present / students.length) * 100 : 0}%` }} /></div></div>
        <div className="stat stat-absent"><span>Absent</span><b>{counts.absent}</b><small>{students.length ? Math.round((counts.absent / students.length) * 100) : 0}% of residents</small><div className="stat-track"><i style={{ width: `${students.length ? (counts.absent / students.length) * 100 : 0}%` }} /></div></div>
        <div className="stat stat-leave"><span>On leave</span><b>{counts.leave}</b><small>{students.length ? Math.round((counts.leave / students.length) * 100) : 0}% of residents</small><div className="stat-track"><i style={{ width: `${students.length ? (counts.leave / students.length) * 100 : 0}%` }} /></div></div>
        <div className="stat stat-pending"><span>Pending</span><b>{counts.pending}</b><small>{completion}% roll call complete · {students.length} residents</small><div className="stat-track"><i style={{ width: `${completion}%` }} /></div></div>
      </section>

      <section className="roll-call-panel card">
        <div className="section-heading">
          <div><h2>Roll call · by room</h2><p className="muted">Tap a status to update a resident.</p></div>
          <label className="search-field"><span className="sr-only">Search name, roll number or room</span><input type="search" placeholder="Search name or room" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        </div>
        <div className="roll-call-toolbar">
          <div className="filter-pills" aria-label="Filter residents">
            {['all', 'pending', 'absent', 'leave'].map((filter) => (
              <button key={filter} className={`filter-pill${statusFilter === filter ? ' selected' : ''}`} onClick={() => setStatusFilter(filter)}>
                {filter === 'all' ? `All ${students.length}` : filter === 'pending' ? `Pending ${counts.pending}` : filter === 'absent' ? `Absent ${counts.absent}` : `On leave ${counts.leave}`}
              </button>
            ))}
          </div>
          <label className="sort-field"><span>Sort</span><select aria-label="Sort students" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="room_no">Sort by room</option>
          <option value="name">Sort by name</option>
          <option value="roll_no">Sort by roll number</option>
          </select></label>
        </div>
        {msg.text && <div className={`${msg.type} message`}>{msg.text}</div>}
        <div className="room-grid">
          {Object.entries(rooms).map(([room, residents]) => (
            <article className="room-card" key={room}>
              <div className="room-heading"><h3>Room {room}</h3><span>{residents.length} {residents.length === 1 ? 'resident' : 'residents'}</span></div>
              {residents.map((s) => (
                <div className="resident-row" key={s.id}>
                  <div className="resident-info"><strong>{s.name}</strong><span>{s.roll_no}</span></div>
                  <div className="resident-actions">
                    {STATUSES.map((st) => (
                      <button key={st} className={`status-button${marks[s.id]?.status === st ? ` active ${st}` : ''}`} aria-pressed={marks[s.id]?.status === st} onClick={() => setStatus(s.id, st)}>
                        {st === 'leave' ? 'On leave' : st[0].toUpperCase() + st.slice(1)}
                      </button>
                    ))}
                  </div>
                  <input className="resident-note" aria-label={`Note for ${s.name}`} placeholder="Add a note (optional)" value={marks[s.id]?.note || ''} onChange={(e) => setNote(s.id, e.target.value)} />
                </div>
              ))}
            </article>
          ))}
        </div>
        {hostelId && !students.length && <p className="empty-state">No active students in this hostel.</p>}
        {!!students.length && !shown.length && <p className="empty-state">No residents match this filter.</p>}
      </section>
    </div>
  );
}
