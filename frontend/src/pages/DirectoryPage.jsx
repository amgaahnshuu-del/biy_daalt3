import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { ROLE, getRoleLabel } from '../utils/roles';

export default function DirectoryPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const [users, setUsers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'USER' });
  const [message, setMessage] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [companyQuery, setCompanyQuery] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedCompanyId, setSelectedCompanyId] = useState('');
  const [userProfile, setUserProfile] = useState(null);
  const [companyProfile, setCompanyProfile] = useState(null);

  const load = () => {
    api.get('/users', { params: userQuery ? { q: userQuery } : {} }).then((res) => setUsers(res.data));
    api.get('/companies', { params: companyQuery ? { q: companyQuery } : {} }).then((res) => setCompanies(res.data));
  };

  useEffect(() => {
    if (user?.role === ROLE.ADMIN) {
      load();
    }
  }, [user?.role]);

  useEffect(() => {
    if (selectedUserId) {
      api.get(`/users/${selectedUserId}/profile`).then((res) => setUserProfile(res.data));
    } else {
      setUserProfile(null);
    }
  }, [selectedUserId]);

  useEffect(() => {
    if (selectedCompanyId) {
      api.get(`/companies/${selectedCompanyId}/profile`).then((res) => setCompanyProfile(res.data));
    } else {
      setCompanyProfile(null);
    }
  }, [selectedCompanyId]);

  const createUser = async (e) => {
    e.preventDefault();
    setMessage('');
    try {
      await api.post('/users', form);
      setForm({ name: '', email: '', password: '', role: 'USER' });
      load();
      setMessage(t('accountCreated'));
    } catch (err) {
      setMessage(err?.response?.data?.message || 'Creation failed.');
    }
  };

  const deleteUser = async (id) => {
    if (user?.role !== 'ADMIN') return;
    setMessage('');
    try {
      await api.delete(`/users/${id}`);
      load();
      setMessage('');
    } catch (err) {
      setMessage(err?.response?.data?.message || 'Delete failed.');
    }
  };

  if (user?.role !== ROLE.ADMIN) {
    return (
      <div className="page">
        <div className="card">{t('staffOnly')}</div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">{t('directoryEyebrow')}</p>
          <h2 className="page-title">{t('directory')}</h2>
          <p className="page-subtitle">{t('directorySubtitle')}</p>
        </div>
      </div>

      {message && <div className="notice">{message}</div>}

      {user?.role === ROLE.ADMIN && (
        <div className="card section">
          <h3>{t('createAccount')}</h3>
          <form className="grid form-grid" onSubmit={createUser}>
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
              <option value={ROLE.USER}>{t('user')}</option>
              <option value={ROLE.COMPANY_ADMIN}>{t('companyAdmin')}</option>
              <option value={ROLE.ADMIN}>{t('admin')}</option>
            </select>
            <button className="btn-primary" type="submit">{t('createAccount')}</button>
          </form>
        </div>
      )}

      <div className="grid cards-2">
        <div className="card section">
          <div className="section-header">
            <h3>{t('users')}</h3>
            <span className="muted">{users.length} {t('total')}</span>
          </div>
          <div className="form-row">
            <input
              placeholder={t('search')}
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
            />
            <button className="btn-secondary" type="button" onClick={load}>{t('search')}</button>
          </div>
          <div className="list">
            {users.map((item) => (
              <div key={item.id} className="list-row">
                <div>
                  <p className="row-title">{item.name}</p>
                  <p className="row-subtitle">{item.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button className="btn-secondary" type="button" onClick={() => setSelectedUserId(item.id)}>
                    {getRoleLabel(item.role, t)}
                  </button>
                  {user?.role === ROLE.ADMIN && (
                    <button
                      className="btn-secondary"
                      type="button"
                      onClick={() => deleteUser(item.id)}
                      disabled={item.id === user?.id}
                    >
                      {t('delete')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card section">
          <div className="section-header">
            <h3>{t('companies')}</h3>
            <span className="muted">{companies.length} {t('total')}</span>
          </div>
          <div className="form-row">
            <input
              placeholder={t('search')}
              value={companyQuery}
              onChange={(e) => setCompanyQuery(e.target.value)}
            />
            <button className="btn-secondary" type="button" onClick={load}>{t('search')}</button>
          </div>
          <div className="list">
            {companies.map((company) => (
              <div key={company.id} className="list-row">
                <div>
                  <p className="row-title">{company.name}</p>
                  <p className="row-subtitle">{company.description || t('noDescription')}</p>
                </div>
                <button className="btn-secondary" type="button" onClick={() => setSelectedCompanyId(company.id)}>
                  {company._count?.products || 0} {t('products')}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {(userProfile || companyProfile) && (
        <div className="grid cards-2">
          {userProfile && (
            <div className="card section">
              <div className="section-header">
                <h3>{t('customerProfile')}</h3>
                <span className="muted">{userProfile.user?.name}</span>
              </div>
              <div className="stat-grid">
                <div className="card stat-card">
                  <p>{t('orders')}</p>
                  <h3>{userProfile.stats?.orders || 0}</h3>
                </div>
                <div className="card stat-card">
                  <p>{t('totalSpent')}</p>
                  <h3>{currency.format(userProfile.stats?.spent || 0)}</h3>
                </div>
                <div className="card stat-card">
                  <p>{t('complaints')}</p>
                  <h3>{userProfile.stats?.complaints || 0}</h3>
                </div>
              </div>
            </div>
          )}
          {companyProfile && (
            <div className="card section">
              <div className="section-header">
                <h3>{t('companyProfile')}</h3>
                <span className="muted">{companyProfile.company?.name}</span>
              </div>
              <div className="stat-grid">
                <div className="card stat-card">
                  <p>{t('orders')}</p>
                  <h3>{companyProfile.stats?.orders || 0}</h3>
                </div>
                <div className="card stat-card">
                  <p>{t('totalRevenue')}</p>
                  <h3>{currency.format(companyProfile.stats?.revenue || 0)}</h3>
                </div>
                <div className="card stat-card">
                  <p>{t('products')}</p>
                  <h3>{companyProfile.stats?.products || 0}</h3>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
