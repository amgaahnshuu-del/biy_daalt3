import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { ROLE, COMPANY_MANAGER_ROLES } from '../utils/roles';

export default function ApplicationsPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [companies, setCompanies] = useState([]);
  const [applications, setApplications] = useState([]);
  const [message, setMessage] = useState('');
  const [note, setNote] = useState('');
  const [form, setForm] = useState({
    fullName: user?.name || '',
    phone: '',
    previousJob: '',
    experience: '',
  });

  const isUser = user?.role === ROLE.USER;
  const isManager = user?.role === ROLE.ADMIN || COMPANY_MANAGER_ROLES.includes(user?.role);

  const loadUserData = async () => {
    const [companiesRes, appsRes] = await Promise.all([
      api.get('/companies'),
      api.get('/applications/mine'),
    ]);
    setCompanies(companiesRes.data);
    setApplications(appsRes.data);
  };

  const loadManagerData = async () => {
    const appsRes = await api.get('/applications');
    setApplications(appsRes.data);
  };

  useEffect(() => {
    if (isUser) {
      loadUserData();
    } else if (isManager) {
      loadManagerData();
    }
  }, [user?.role]);

  const apply = async (companyId) => {
    setMessage('');
    try {
      await api.post('/applications', {
        companyId,
        fullName: form.fullName,
        phone: form.phone,
        previousJob: form.previousJob,
        experience: form.experience,
        message: note || undefined,
      });
      setNote('');
      setForm({
        fullName: user?.name || '',
        phone: '',
        previousJob: '',
        experience: '',
      });
      await loadUserData();
      setMessage(t('applicationSubmitted'));
    } catch (err) {
      setMessage(err?.response?.data?.message || 'Failed to apply.');
    }
  };

  const decide = async (id, status) => {
    setMessage('');
    try {
      await api.patch(`/applications/${id}`, { status });
      await loadManagerData();
      setMessage(t('applicationUpdated'));
    } catch (err) {
      setMessage(err?.response?.data?.message || 'Failed to update.');
    }
  };

  const statusLabel = (status) => t(status.toLowerCase());

  const canManage = useMemo(() => isManager, [isManager]);

  if (!isUser && !isManager) {
    return (
      <div className="page">
        <div className="card">{t('applicationsOnly')}</div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">{t('applications')}</p>
          <h2 className="page-title">{t('applications')}</h2>
          <p className="page-subtitle">{isUser ? t('applyToCompany') : t('reviewApplications')}</p>
        </div>
      </div>

      {message && <div className="notice">{message}</div>}

      {isUser && (
        <>
          <div className="card section">
            <h3>{t('applyToCompany')}</h3>
            <div className="grid form-grid">
              <input
                placeholder={t('fullName')}
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
              />
              <input
                placeholder={t('phone')}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                required
              />
              <input
                placeholder={t('previousJob')}
                value={form.previousJob}
                onChange={(e) => setForm({ ...form, previousJob: e.target.value })}
                required
              />
              <input
                placeholder={t('experience')}
                value={form.experience}
                onChange={(e) => setForm({ ...form, experience: e.target.value })}
                required
              />
            </div>
            <label className="stack">
              {t('messageOptional')}
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t('messagePlaceholder')}
              />
            </label>
            <div className="grid cards-3">
              {companies.map((company) => (
                <div key={company.id} className="card">
                  <div>
                    <h3 className="card-title">{company.name}</h3>
                    <p className="muted">{company.description || t('noDescription')}</p>
                  </div>
                  <button className="btn-primary" onClick={() => apply(company.id)}>{t('apply')}</button>
                </div>
              ))}
            </div>
          </div>

          <div className="card section">
            <h3>{t('myApplications')}</h3>
            <div className="list">
              {applications.map((item) => (
                <div key={item.id} className="list-row">
                  <div>
                    <p className="row-title">{item.company?.name || t('company')}</p>
                    <p className="row-subtitle">{t('status')}: {statusLabel(item.status)}</p>
                    <p className="muted">{item.fullName} · {item.phone}</p>
                    <p className="muted">{t('previousJob')}: {item.previousJob}</p>
                    <p className="muted">{t('experience')}: {item.experience}</p>
                  </div>
                  <div className="row-meta">
                    <span className="pill">{statusLabel(item.status)}</span>
                  </div>
                </div>
              ))}
              {!applications.length && <p className="muted">{t('noApplications')}</p>}
            </div>
          </div>
        </>
      )}

      {isManager && (
        <div className="card section">
          <h3>{t('reviewApplications')}</h3>
          <div className="list">
            {applications.map((item) => (
              <div key={item.id} className="list-row">
                <div>
                  <p className="row-title">{item.fullName} · {item.company?.name}</p>
                  <p className="row-subtitle">{item.user?.email} · {item.phone}</p>
                  <p className="muted">{t('previousJob')}: {item.previousJob}</p>
                  <p className="muted">{t('experience')}: {item.experience}</p>
                  {item.message && <p className="muted">{item.message}</p>}
                </div>
                <div className="row-meta">
                  <span className="pill">{statusLabel(item.status)}</span>
                  {canManage && item.status === 'PENDING' && (
                    <div className="inline-actions">
                      <button className="btn-primary" onClick={() => decide(item.id, 'APPROVED')}>{t('approve')}</button>
                      <button className="btn-secondary" onClick={() => decide(item.id, 'REJECTED')}>{t('reject')}</button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {!applications.length && <p className="muted">{t('noApplications')}</p>}
          </div>
        </div>
      )}
    </div>
  );
}
