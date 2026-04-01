import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';

export default function ActivitiesPage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ type: 'CALL', note: '' });
  const { t } = useLanguage();

  const load = () => api.get('/activities').then((res) => setItems(res.data));
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    await api.post('/activities', form);
    setForm({ type: 'CALL', note: '' });
    load();
  };

  return (
    <div className="grid gap-6 md:grid-cols-[380px_1fr]">
      <form onSubmit={submit} className="card space-y-3">
        <h1 className="text-xl font-bold">{t('addActivity')}</h1>
        <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
          <option value="CALL">{t('call')}</option>
          <option value="EMAIL">{t('emailOption')}</option>
          <option value="MEETING">{t('meeting')}</option>
        </select>
        <textarea placeholder={t('note')} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
        <button type="submit">{t('create')}</button>
      </form>
      <div className="card space-y-3">
        {items.map((x) => (
          <div key={x.id} className="rounded-xl border border-slate-800 p-3">
            <div>{t(x.type.toLowerCase())}</div>
            <div className="text-sm text-slate-400">{x.note}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
