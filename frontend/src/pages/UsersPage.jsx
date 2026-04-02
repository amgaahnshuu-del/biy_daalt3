import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { ROLE, getRoleLabel } from '../utils/roles';

export default function UsersPage() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'USER' });
  const [error, setError] = useState('');
  const { user } = useAuth();
  const { t } = useLanguage();
  const canManageUsers = user?.role === ROLE.ADMIN;

  const load = () =>
    api
      .get('/users')
      .then((res) => {
        setItems(res.data);
        setError('');
      })
      .catch((err) => {
        setItems([]);
        if (err?.response?.status === 403) {
          setError('Only ADMIN can manage users.');
        } else {
          setError(err?.response?.data?.message || 'Failed to load users.');
        }
      });
  useEffect(() => { load(); }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (!canManageUsers) {
      setError('Only ADMIN can manage users.');
      return;
    }
    try {
      await api.post('/users', form);
      setForm({ name: '', email: '', password: '', role: 'USER' });
      setError('');
      load();
    } catch (err) {
      if (err?.response?.status === 403) {
        setError('Only ADMIN can manage users.');
      } else {
        setError(err?.response?.data?.message || 'Failed to create user.');
      }
    }
  };

  const removeUser = async (id) => {
    if (!canManageUsers) return;
    try {
      await api.delete(`/users/${id}`);
      load();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to delete user.');
    }
  };

  return (
    <div className="grid gap-6 md:grid-cols-[380px_1fr]">
      <form onSubmit={submit} className={`card space-y-3 ${!canManageUsers ? 'opacity-60' : ''}`}>
        <h1 className="text-xl font-bold">{t('addTeamMember')}</h1>
        {error && <p className="text-sm text-amber-300">{error}</p>}
        <input placeholder={t('name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input placeholder={t('email')} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input type="password" placeholder={t('password')} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
          <option value={ROLE.USER}>{t('user')}</option>
          <option value={ROLE.COMPANY_ADMIN}>{t('companyAdmin')}</option>
          <option value={ROLE.ADMIN}>{t('admin')}</option>
        </select>
        <button type="submit" disabled={!canManageUsers}>{t('createUser')}</button>
      </form>
      <div className="card space-y-3">
        {items.map((x) => (
          <div key={x.id} className="rounded-xl border border-slate-800 p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div>{x.name}</div>
                <div className="text-sm text-slate-400">{x.email}</div>
                <div className="text-sm">{getRoleLabel(x.role, t)}</div>
              </div>
              {canManageUsers && (
                <button
                  type="button"
                  onClick={() => removeUser(x.id)}
                  disabled={x.id === user?.id}
                >
                  {t('delete')}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
