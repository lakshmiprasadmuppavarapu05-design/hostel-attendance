import { useEffect, useState } from 'react';
import { supabase } from '../supabase';

const empty = { roll_no: '', name: '', room_no: '', phone: '', guardian_phone: '' };

export default function Students({ profile }) {
  const isAdmin = profile.role === 'admin';
  const [hostels, setHostels] = useState([]);
  const [hostelId, setHostelId] = useState(isAdmin ? '' : profile.hostel_id || '');
  const [students, setStudents] = useState([]);
  const [form, setForm] = useState(empty);
  const [admissionCopy, setAdmissionCopy] = useState(null);
  const [editId, setEditId] = useState(null);
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!isAdmin) return;
    supabase.from('hostels').select('*').order('name').then(({ data }) => {
      setHostels(data || []);
      if (data?.length && !hostelId) setHostelId(data[0].id);
    });
    // eslint-disable-next-line
  }, []);

  useEffect(() => {
    if (hostelId) load();
    // eslint-disable-next-line
  }, [hostelId]);

  async function load() {
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .eq('hostel_id', hostelId)
      .order('room_no')
      .order('name');
    if (error) setMsg({ type: 'error', text: error.message });
    else setStudents(data || []);
  }

  async function submit(e) {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    const payload = { ...form, hostel_id: hostelId };
    const q = editId
      ? supabase.from('students').update(payload).eq('id', editId).select('id').single()
      : supabase.from('students').insert(payload).select('id').single();
    const { data: saved, error } = await q;
    if (error) return setMsg({ type: 'error', text: error.message });
    if (admissionCopy) {
      const safeName = admissionCopy.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${hostelId}/${saved.id}/${Date.now()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from('admission-copies').upload(path, admissionCopy, { upsert: true });
      if (uploadError) return setMsg({ type: 'error', text: `Student saved, but admission copy upload failed: ${uploadError.message}` });
      const { error: pathError } = await supabase.from('students').update({ admission_copy_path: path }).eq('id', saved.id);
      if (pathError) return setMsg({ type: 'error', text: `Copy uploaded, but could not link it to the student: ${pathError.message}` });
    }
    setForm(empty);
    setAdmissionCopy(null);
    setEditId(null);
    load();
  }

  function edit(s) {
    setEditId(s.id);
    setForm({
      roll_no: s.roll_no,
      name: s.name,
      room_no: s.room_no || '',
      phone: s.phone || '',
      guardian_phone: s.guardian_phone || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function toggleActive(s) {
    await supabase.from('students').update({ active: !s.active }).eq('id', s.id);
    load();
  }

  async function remove(s) {
    if (!confirm(`Delete ${s.name}? Their attendance records will also be deleted.`)) return;
    const { error } = await supabase.from('students').delete().eq('id', s.id);
    if (error) setMsg({ type: 'error', text: error.message });
    else load();
  }

  async function openAdmissionCopy(s) {
    if (!s.admission_copy_path) return;
    const { data, error } = await supabase.storage.from('admission-copies').createSignedUrl(s.admission_copy_path, 60);
    if (error) setMsg({ type: 'error', text: error.message });
    else window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  const shown = students.filter((s) =>
    (s.name + s.roll_no + (s.room_no || '')).toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      {isAdmin && (
        <div className="card">
          <h2>{editId ? 'Edit student' : 'Add student'}</h2>
          <div className="row">
            <select value={hostelId} onChange={(e) => setHostelId(e.target.value)}>
              {hostels.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
            </select>
          </div>
          <form className="row" onSubmit={submit}>
            <input placeholder="Roll no *" value={form.roll_no} onChange={(e) => setForm({ ...form, roll_no: e.target.value })} required />
            <input placeholder="Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <input placeholder="Room no" value={form.room_no} onChange={(e) => setForm({ ...form, room_no: e.target.value })} />
            <input placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <input placeholder="Guardian phone" value={form.guardian_phone} onChange={(e) => setForm({ ...form, guardian_phone: e.target.value })} />
            <label className="muted">Admission copy (PDF or image){' '}
              <input type="file" accept="application/pdf,image/*" onChange={(e) => setAdmissionCopy(e.target.files?.[0] || null)} />
            </label>
            <button disabled={!hostelId}>{editId ? 'Update' : 'Add'}</button>
            {editId && (
              <button type="button" className="secondary" onClick={() => { setEditId(null); setForm(empty); setAdmissionCopy(null); }}>
                Cancel
              </button>
            )}
          </form>
          {msg.text && <div className={msg.type}>{msg.text}</div>}
        </div>
      )}

      <div className="card">
        <h2>Students ({students.length})</h2>
        <div className="row">
          <input placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <table>
          <thead>
            <tr><th>Room</th><th>Roll no</th><th>Name</th><th>Phone</th><th>Guardian</th><th>Admission copy</th><th>Active</th>{isAdmin && <th></th>}</tr>
          </thead>
          <tbody>
            {shown.map((s) => (
              <tr key={s.id} style={{ opacity: s.active ? 1 : 0.5 }}>
                <td>{s.room_no}</td>
                <td>{s.roll_no}</td>
                <td>{s.name}</td>
                <td>{s.phone}</td>
                <td>{s.guardian_phone}</td>
                <td>{s.admission_copy_path ? <button className="secondary" onClick={() => openAdmissionCopy(s)}>View copy</button> : '—'}</td>
                <td>{s.active ? 'Yes' : 'No'}</td>
                {isAdmin && (
                  <td>
                    <button className="secondary" onClick={() => edit(s)}>Edit</button>{' '}
                    <button className="secondary" onClick={() => toggleActive(s)}>{s.active ? 'Deactivate' : 'Activate'}</button>{' '}
                    <button className="danger" onClick={() => remove(s)}>Delete</button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
