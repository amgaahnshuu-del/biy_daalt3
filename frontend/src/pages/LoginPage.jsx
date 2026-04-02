import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function LoginPage() {
  const [mode, setMode] = useState('login');
  const [selectedIndustry, setSelectedIndustry] = useState(null);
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
  const formRef = useRef(null);

  const isRegister = mode === 'register';
  const isCompany = form.role === 'COMPANY';

  const industries = [
    { id: 'business', label: 'Бизнес үйлчилгээ' },
    { id: 'real-estate', label: 'Үл хөдлөх' },
    { id: 'it', label: 'Программ хангамж' },
    { id: 'media', label: 'Маркетинг & медиа' },
    { id: 'manufacturing', label: 'Үйлдвэрлэл' },
    { id: 'finance', label: 'Санхүү' },
    { id: 'consumer', label: 'Хэрэглээний бараа' },
    { id: 'health', label: 'Эрүүл мэнд' },
    { id: 'other', label: 'Бусад' },
  ];

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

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
    <div className="landing-shell">
      <header className="landing-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">●</span>
          <span className="brand-name">Kompan CRM</span>
        </div>
        <div className="header-actions">
          <button className="btn-ghost" onClick={() => setMode('login')}>
            {t('login')}
          </button>
          <button className="btn-primary" onClick={() => { setMode('register'); scrollToForm(); }}>
            {t('register')}
          </button>
        </div>
      </header>

      <main className="landing-main">
        <section className="hero">
          <h1 className="hero-title">{t('heroTitle')}</h1>
          <p className="hero-subtitle">{t('heroSubtitle')}</p>
          <p className="hero-prompt">{t('heroPrompt')}</p>
          <div className="industry-grid">
            {industries.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`industry-card ${selectedIndustry === item.id ? 'active' : ''}`}
                onClick={() => setSelectedIndustry(item.id)}
              >
                <span className="industry-check" aria-hidden="true" />
                <span className="industry-label">{item.label}</span>
              </button>
            ))}
          </div>
          <div className="hero-cta">
            <button className="btn-primary" onClick={() => { setMode('register'); scrollToForm(); }}>
              {t('getStarted')}
            </button>
            <span className="hero-note">{t('noCard')}</span>
          </div>
        </section>

        <section className="auth-panel" ref={formRef}>
          <div className="auth-card">
            <div className="auth-head">
              <h2 className="auth-title">{isRegister ? t('register') : t('login')}</h2>
              <p className="auth-subtitle">{isRegister ? t('createAccount') : t('continue')}</p>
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
          </div>
        </section>
      </main>
    </div>
  );
}
