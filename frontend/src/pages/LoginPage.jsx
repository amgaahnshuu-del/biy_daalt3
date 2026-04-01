import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function LoginPage() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'USER',
    companyName: '',
    companyDescription: '',
    companyPhone: '',
    companyAddress: '',
  });
  const [error, setError] = useState('');
  const { login } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const isRegister = mode === 'register';
  const isCompany = form.role === 'COMPANY';

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (isRegister) {
        const payload = {
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
          companyName: form.companyName || undefined,
          companyDescription: form.companyDescription || undefined,
          companyPhone: form.companyPhone || undefined,
          companyAddress: form.companyAddress || undefined,
        };
        const { data } = await api.post('/auth/register', payload);
        login(data);
      } else {
        const { data } = await api.post('/auth/login', { email: form.email, password: form.password });
        login(data);
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed');
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div>
          <p className="eyebrow">{t('loginEyebrow')}</p>
          <h1 className="auth-title">{t('loginTitle')}</h1>
          <p className="auth-subtitle">{t('loginSubtitle')}</p>
        </div>

        <div className="auth-tabs">
          <button className={mode === 'login' ? 'tab active' : 'tab'} onClick={() => setMode('login')}>
            {t('login')}
          </button>
          <button className={mode === 'register' ? 'tab active' : 'tab'} onClick={() => setMode('register')}>
            {t('register')}
          </button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          {isRegister && (
            <>
              <div className="form-row">
                <label>
                  {t('fullName')}
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder={t('fullName')}
                    required
                  />
                </label>
                <label>
                  {t('accountType')}
                  <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                    <option value="USER">{t('userBuyer')}</option>
                    <option value="COMPANY">{t('companySeller')}</option>
                  </select>
                </label>
              </div>
              {isCompany && (
                <>
                  <label>
                    {t('companyName')}
                    <input
                      value={form.companyName}
                      onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                      placeholder={t('companyName')}
                    />
                  </label>
                  <label>
                    {t('companyDescription')}
                    <textarea
                      value={form.companyDescription}
                      onChange={(e) => setForm({ ...form, companyDescription: e.target.value })}
                      placeholder={t('companyDescriptionPlaceholder')}
                      rows={3}
                    />
                  </label>
                  <div className="form-row">
                    <label>
                      {t('phone')}
                      <input
                        value={form.companyPhone}
                        onChange={(e) => setForm({ ...form, companyPhone: e.target.value })}
                        placeholder={t('phone')}
                      />
                    </label>
                    <label>
                      {t('address')}
                      <input
                        value={form.companyAddress}
                        onChange={(e) => setForm({ ...form, companyAddress: e.target.value })}
                        placeholder={t('address')}
                      />
                    </label>
                  </div>
                </>
              )}
            </>
          )}

          <label>
            {t('email')}
            <input
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="name@company.com"
              required
            />
          </label>
          <label>
            {t('password')}
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={t('passwordHint')}
              required
            />
          </label>

          {error && <p className="error-text">{error}</p>}

          <button className="btn-primary" type="submit">
            {isRegister ? t('createAccount') : t('continue')}
          </button>
        </form>

        <div className="demo-note">
          <p>{t('demoLogins')}</p>
          <p>{t('demoPassword')}</p>
        </div>
      </div>
    </div>
  );
}
