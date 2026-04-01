import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';

const STAGES = ['PROSPECT', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST'];

export default function DealsPage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ title: '', value: 0, stage: 'PROSPECT', expectedCloseDate: '' });
  const { t } = useLanguage();

  const load = () => api.get('/deals').then((res) => setItems(res.data.items));
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      value: Number(form.value),
      expectedCloseDate: form.expectedCloseDate
        ? new Date(form.expectedCloseDate).toISOString()
        : undefined,
    };
    await api.post('/deals', payload);
    setForm({ title: '', value: 0, stage: 'PROSPECT', expectedCloseDate: '' });
    load();
  };

  const move = async (id, stage) => {
    await api.patch(`/deals/${id}/stage`, { stage });
    load();
  };

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="card flex flex-wrap gap-3">
        <input placeholder={t('dealTitle')} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <input type="number" placeholder={t('value')} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} />
        <input type="date" value={form.expectedCloseDate} onChange={(e) => setForm({ ...form, expectedCloseDate: e.target.value })} />
        <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value })}>
          {STAGES.map((x) => <option key={x} value={x}>{t(x.toLowerCase())}</option>)}
        </select>
        <button type="submit">{t('createDeal')}</button>
      </form>

      <div className="grid gap-4 md:grid-cols-5">
        {STAGES.map((stage) => (
          <div key={stage} className="card">
            <h2 className="mb-3 font-bold">{t(stage.toLowerCase())}</h2>
            <div className="space-y-3">
              {items.filter((x) => x.stage === stage).map((x) => (
                <div key={x.id} className="rounded-xl border border-slate-800 p-3">
                  <div>{x.title}</div>
                  <div className="text-sm text-slate-400">${x.value}</div>
                  {x.expectedCloseDate && (
                    <div className="text-xs text-slate-500">
                      {new Date(x.expectedCloseDate).toLocaleDateString()}
                    </div>
                  )}
                  <select className="mt-2 w-full" value={x.stage} onChange={(e) => move(x.id, e.target.value)}>
                    {STAGES.map((s) => <option key={s} value={s}>{t(s.toLowerCase())}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
