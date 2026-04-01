import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';

export default function ContactsPage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ name: '', phone: '', email: '', company: '', status: 'LEAD' });
  const { t } = useLanguage();

  const load = () => api.get('/contacts').then((res) => setItems(res.data.items));
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    await api.post('/contacts', form);
    setForm({ name: '', phone: '', email: '', company: '', status: 'LEAD' });
    load();
  };

  return (
    <div className="grid gap-6 md:grid-cols-[380px_1fr]">
      <form onSubmit={submit} className="card space-y-3">
        <h1 className="text-xl font-bold">{t('addContact')}</h1>
        <input placeholder={t('name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input placeholder={t('phone')} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <input placeholder={t('email')} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input placeholder={t('company')} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
        <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
          <option value="LEAD">{t('lead')}</option>
          <option value="ACTIVE">{t('active')}</option>
          <option value="INACTIVE">{t('inactive')}</option>
        </select>
        <button type="submit">{t('create')}</button>
      </form>

      <div className="card">
        <h1 className="mb-4 text-xl font-bold">{t('contacts')}</h1>
        <div className="space-y-3">
          {items.map((x) => (
            <div key={x.id} className="rounded-xl border border-slate-800 p-3">
              <div className="font-semibold">{x.name}</div>
              <div className="text-sm text-slate-400">{x.email || '-'} • {x.company || '-'}</div>
              <div className="text-sm">{t(x.status.toLowerCase())}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
