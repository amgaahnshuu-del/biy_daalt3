import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { ROLE, getRoleLabel } from '../utils/roles';

export default function StaffPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: ROLE.COMPANY_EMPLOYEE });
  const [message, setMessage] = useState('');

  const canManage = user?.role === ROLE.COMPANY_ADMIN;
  const canView = user?.role === ROLE.COMPANY_ADMIN || user?.role === ROLE.COMPANY_AGENT;

  const load = () => {
    api.get('/users')
      .then((res) => setItems(res.data))
      .catch(() => setItems([]));
  };

  useEffect(() => {
    if (canView) load();
  }, [canView]);

  const createStaff = async (e) => {
    e.preventDefault();
    setMessage('');
    try {
      await api.post('/users', form);
      setForm({ name: '', email: '', password: '', role: ROLE.COMPANY_EMPLOYEE });
      load();
      setMessage(t('staffCreated'));
    } catch (err) {
      setMessage(err?.response?.data?.message || 'Creation failed.');
    }
  };

  const removeStaff = async (id) => {
    setMessage('');
    try {
      await api.delete(`/users/${id}`);
      load();
    } catch (err) {
      setMessage(err?.response?.data?.message || 'Delete failed.');
    }
  };

  if (!canView) {
    return (
      <div className="page">
        <div className="card">{t('staffAccessOnly')}</div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">{t('navStaff')}</p>
          <h2 className="page-title">{t('navStaff')}</h2>
          <p className="page-subtitle">{t('staffManagementSubtitle')}</p>
        </div>
      </div>

      {message && <div className="notice">{message}</div>}

      {canManage && (
        <div className="card section">
          <h3>{t('createStaffAccount')}</h3>
          <form className="grid form-grid" onSubmit={createStaff}>
            <input
              placeholder={t('fullName')}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <input
              placeholder={t('email')}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
            <input
              type="password"
              placeholder={t('password')}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value={ROLE.COMPANY_EMPLOYEE}>{t('employee')}</option>
              <option value={ROLE.COMPANY_AGENT}>{t('companyAgent')}</option>
            </select>
            <button className="btn-primary" type="submit">{t('create')}</button>
          </form>
        </div>
      )}

      <div className="card section">
        <div className="section-header">
          <h3>{t('users')}</h3>
          <span className="muted">{items.length} {t('total')}</span>
        </div>
        <div className="list">
          {items.map((item) => (
            <div key={item.id} className="list-row">
              <div>
                <p className="row-title">{item.name}</p>
                <p className="row-subtitle">{item.email}</p>
                <p className="muted">{getRoleLabel(item.role, t)}</p>
              </div>
              <div className="row-meta">
                {canManage && (
                  <button
                    className="btn-secondary"
                    type="button"
                    onClick={() => removeStaff(item.id)}
                    disabled={item.id === user?.id}
                  >
                    {t('delete')}
                  </button>
                )}
              </div>
            </div>
          ))}
          {!items.length && <p className="muted">{t('noStaff')}</p>}
        </div>
      </div>
    </div>
  );
}
