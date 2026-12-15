import { useEffect, useState } from 'react';
import { supabase } from '../supabase';

export default function Hostels() {
  const [hostels, setHostels] = useState([]);
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => { load(); }, []);

  async function load() {
    const { data } = await supabase.from('hostels').select('*').order('name');
    setHostels(data || []);
  }

  async function add(e) {
    e.preventDefault();
    const { error } = await supabase.from('hostels').insert({ name: name.trim() });
    setMsg(error ? { type: 'error', text: error.message } : { type: '', text: '' });
    if (!error) { setName(''); load(); }
  }

  function startRename(hostel) {
    setEditingId(hostel.id);
    setEditingName(hostel.name);
    setMsg({ type: '', text: '' });
  }

  async function rename(e) {
    e.preventDefault();
    const nextName = editingName.trim();
    if (!nextName) return setMsg({ type: 'error', text: 'Hostel name cannot be empty.' });
    const { error } = await supabase.from('hostels').update({ name: nextName }).eq('id', editingId);
    if (error) return setMsg({ type: 'error', text: error.message });
    setEditingId(null);
    setEditingName('');
    setMsg({ type: 'ok', text: 'Hostel renamed.' });
    load();
  }

  async function remove(h) {
    if (!confirm(`Delete hostel "${h.name}" and ALL its students and attendance?`)) return;
    const { error } = await supabase.from('hostels').delete().eq('id', h.id);
    setMsg(error ? { type: 'error', text: error.message } : { type: '', text: '' });
    load();
  }

  return (
    <div className="card">
      <h2>Hostels</h2>
      <form className="row" onSubmit={add}>
        <input placeholder="Hostel name (e.g. Boys Hostel A)" value={name} onChange={(e) => setName(e.target.value)} required />
        <button>Add hostel</button>
      </form>
      {msg.text && <div className={msg.type}>{msg.text}</div>}
      <table>
        <thead><tr><th>Name</th><th>Actions</th></tr></thead>
        <tbody>
          {hostels.map((h) => (
            <tr key={h.id}>
              <td>
                {editingId === h.id ? (
                  <form className="row" onSubmit={rename}>
                    <input aria-label="New hostel name" value={editingName} onChange={(e) => setEditingName(e.target.value)} required autoFocus />
                    <button>Save name</button>
                    <button type="button" className="secondary" onClick={() => { setEditingId(null); setEditingName(''); setMsg({ type: '', text: '' }); }}>Cancel</button>
                  </form>
                ) : h.name}
              </td>
              <td>
                {editingId !== h.id && <button className="secondary" onClick={() => startRename(h)}>Rename</button>}{' '}
                <button className="danger" onClick={() => remove(h)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
