import { useEffect, useState } from 'react';
import { supabase } from '../supabase';

export default function Users({ profile }) {
  const [users, setUsers] = useState([]);
  const [hostels, setHostels] = useState([]);
  const [students, setStudents] = useState([]);
  const [linkSteps, setLinkSteps] = useState({});
  const [deletingId, setDeletingId] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => { load(); }, []);

  async function load() {
    const [{ data: u }, { data: h }, { data: s }] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at'),
      supabase.from('hostels').select('*').order('name'),
      supabase.from('students').select('id,name,roll_no,hostel_id').order('name'),
    ]);
    setUsers(u || []);
    setHostels(h || []);
    setStudents(s || []);
  }

  async function update(id, patch) {
    const { error } = await supabase.from('profiles').update(patch).eq('id', id);
    setMsg(error ? { type: 'error', text: error.message } : { type: 'ok', text: 'Updated.' });
    load();
  }

  async function deleteUser(user) {
    const label = user.full_name || user.email || 'this user';
    if (!window.confirm(`Permanently delete ${label} and their login account? This cannot be undone.`)) return;

    setDeletingId(user.id);
    setMsg({ type: '', text: '' });
    const { error } = await supabase.functions.invoke('admin-delete-user', {
      body: { userId: user.id },
    });
    setDeletingId('');

    if (error) {
      setMsg({ type: 'error', text: error.message || 'Could not delete user.' });
      return;
    }

    setMsg({ type: 'ok', text: `${label} and their login account were deleted.` });
    load();
  }

  function changeRole(u, role) {
    // Clear fields that do not apply to the new role
    const patch = { role };
    if (role !== 'student') patch.student_id = null;
    if (role === 'admin' || role === 'pending') patch.hostel_id = null;
    update(u.id, patch);
  }

  const linkedIds = new Set(users.map((u) => u.student_id).filter(Boolean));
  const setLinkStep = (userId, step) => setLinkSteps((steps) => ({ ...steps, [userId]: step }));

  return (
    <div className="card">
      <h2>Users</h2>
      <p className="muted">
        New sign-ups appear as "pending". Choose a role: <b>warden</b> (pick their hostel), <b>student</b>{' '}
        (choose their hostel, then link to their student record so they can only see their own attendance) or <b>admin</b>. You can
        change a role at any time.
      </p>
      {msg.text && <div className={msg.type}>{msg.text}</div>}
      <table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Hostel / Student record</th><th>Actions</th></tr></thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id}>
              <td>{u.full_name}</td>
              <td>{u.email}</td>
              <td>
                <select
                  value={u.role}
                  disabled={u.id === profile?.id && u.role === 'admin'}
                  title={u.id === profile?.id && u.role === 'admin' ? 'Your admin role cannot be changed from this page.' : undefined}
                  onChange={(e) => changeRole(u, e.target.value)}
                >
                  <option value="pending">pending</option>
                  <option value="warden">warden</option>
                  <option value="student">student</option>
                  <option value="admin">admin</option>
                </select>
              </td>
              <td>
                {u.role === 'warden' && (
                  <select value={u.hostel_id || ''} onChange={(e) => update(u.id, { hostel_id: e.target.value || null })}>
                    <option value="">-- choose hostel --</option>
                    {hostels.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                  </select>
                )}
                {u.role === 'student' && (
                  <div>
                    {(linkSteps[u.id] || (u.student_id ? 2 : 1)) === 1 ? (
                      <div className="row">
                        <label>Step 1: Choose hostel{' '}
                          <select
                            aria-label={`Hostel for ${u.full_name || u.email}`}
                            value={u.hostel_id || ''}
                            onChange={(e) => {
                              setLinkStep(u.id, 1);
                              update(u.id, { hostel_id: e.target.value || null, student_id: null });
                            }}
                          >
                            <option value="">-- choose hostel --</option>
                            {hostels.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                          </select>
                        </label>
                        <button type="button" disabled={!u.hostel_id} onClick={() => setLinkStep(u.id, 2)}>Next</button>
                      </div>
                    ) : (
                      <div className="row">
                        <span className="muted">Step 2: Choose student in {hostels.find((h) => h.id === u.hostel_id)?.name || 'selected hostel'}</span>
                        <select
                          aria-label={`Student record for ${u.full_name || u.email}`}
                          value={u.student_id || ''}
                          onChange={(e) => {
                            const studentId = e.target.value || null;
                            const student = students.find((s) => s.id === studentId);
                            update(u.id, { student_id: studentId, hostel_id: student?.hostel_id || u.hostel_id });
                          }}
                        >
                          <option value="">-- choose student --</option>
                          {students
                            .filter((s) => s.hostel_id === u.hostel_id && (!linkedIds.has(s.id) || s.id === u.student_id))
                            .map((s) => (
                              <option key={s.id} value={s.id}>{s.name} ({s.roll_no})</option>
                            ))}
                        </select>
                        <button type="button" className="secondary" onClick={() => setLinkStep(u.id, 1)}>Back</button>
                      </div>
                    )}
                  </div>
                )}
                {(u.role === 'admin' || u.role === 'pending') && <span className="muted">-</span>}
              </td>
              <td>
                <button
                  type="button"
                  className="danger"
                  disabled={deletingId === u.id}
                  onClick={() => deleteUser(u)}
                >
                  {deletingId === u.id ? 'Deleting…' : 'Delete user'}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
