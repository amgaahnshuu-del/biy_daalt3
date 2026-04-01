import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';

export default function RemindersPage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ title: '', message: '', emailTo: '', remindAt: '' });
  const [currentTime, setCurrentTime] = useState(new Date());
  const { t, locale } = useLanguage();

  const load = () => api.get('/reminders').then((res) => setItems(res.data));
  useEffect(() => { load(); }, []);

  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    await api.post('/reminders', form);
    setForm({ title: '', message: '', emailTo: '', remindAt: '' });
    load();
  };

  return (
    <div className="grid gap-6 md:grid-cols-[380px_1fr]">
      <form onSubmit={submit} className="card space-y-3">
        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-bold">{t('createReminder')}</h1>
          <p className="text-sm text-slate-400">{t('currentTime')}: {currentTime.toLocaleString(locale === 'mn' ? 'mn-MN' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</p>
        </div>
        <input placeholder={t('title')} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <textarea placeholder={t('message')} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
        <input placeholder={t('email')} value={form.emailTo} onChange={(e) => setForm({ ...form, emailTo: e.target.value })} />
        <input type="datetime-local" value={form.remindAt} onChange={(e) => setForm({ ...form, remindAt: new Date(e.target.value).toISOString() })} />
        <button type="submit">{t('queueReminder')}</button>
      </form>
      <div className="card space-y-3">
        {items.map((x) => (
          <div key={x.id} className="rounded-xl border border-slate-800 p-3">
            <div>{x.title}</div>
            <div className="text-sm text-slate-400">{x.emailTo}</div>
            <div className="text-sm">{new Date(x.remindAt).toLocaleString()} • {x.status}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
