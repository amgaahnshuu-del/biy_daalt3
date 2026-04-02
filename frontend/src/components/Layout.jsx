import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getRoleLabel } from '../utils/roles';

const navByRole = {
  USER: [
    { to: '/dashboard', labelKey: 'navDashboard' },
    { to: '/contacts', labelKey: 'navContacts' },
    { to: '/deals', labelKey: 'navDeals' },
    { to: '/activities', labelKey: 'navActivities' },
    { to: '/reminders', labelKey: 'navReminders' },
    { to: '/market', labelKey: 'navMarketplace' },
    { to: '/applications', labelKey: 'navApplications' },
    { to: '/orders', labelKey: 'navOrders' },
    { to: '/complaints', labelKey: 'navComplaints' },
    { to: '/notifications', labelKey: 'navNotifications' },
  ],
  COMPANY_ADMIN: [
    { to: '/dashboard', labelKey: 'navDashboard' },
    { to: '/contacts', labelKey: 'navContacts' },
    { to: '/deals', labelKey: 'navDeals' },
    { to: '/activities', labelKey: 'navActivities' },
    { to: '/reminders', labelKey: 'navReminders' },
    { to: '/products', labelKey: 'navProducts' },
    { to: '/orders', labelKey: 'navSales' },
    { to: '/complaints', labelKey: 'navComplaints' },
    { to: '/applications', labelKey: 'navApplications' },
    { to: '/staff', labelKey: 'navStaff' },
    { to: '/notifications', labelKey: 'navNotifications' },
  ],
  COMPANY_AGENT: [
    { to: '/dashboard', labelKey: 'navDashboard' },
    { to: '/products', labelKey: 'navProducts' },
    { to: '/orders', labelKey: 'navSales' },
    { to: '/complaints', labelKey: 'navComplaints' },
    { to: '/applications', labelKey: 'navApplications' },
    { to: '/staff', labelKey: 'navStaff' },
    { to: '/notifications', labelKey: 'navNotifications' },
  ],
  COMPANY_EMPLOYEE: [
    { to: '/dashboard', labelKey: 'navDashboard' },
    { to: '/products', labelKey: 'navProducts' },
    { to: '/orders', labelKey: 'navSales' },
  ],
  ADMIN: [
    { to: '/dashboard', labelKey: 'navDashboard' },
    { to: '/contacts', labelKey: 'navContacts' },
    { to: '/deals', labelKey: 'navDeals' },
    { to: '/activities', labelKey: 'navActivities' },
    { to: '/reminders', labelKey: 'navReminders' },
    { to: '/directory', labelKey: 'navDirectory' },
    { to: '/orders', labelKey: 'navAllOrders' },
    { to: '/complaints', labelKey: 'navComplaints' },
    { to: '/applications', labelKey: 'navApplications' },
    { to: '/activity', labelKey: 'navActivity' },
    { to: '/notifications', labelKey: 'navNotifications' },
  ],
};

export default function Layout() {
  const { logout, user } = useAuth();
  const { t, locale, setLocale } = useLanguage();
  const navItems = navByRole[user?.role] || [];

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">{t('appEyebrow')}</p>
          <h1 className="app-title">{t('appTitle')}</h1>
          <p className="app-subtitle">{t('appSubtitle')}</p>
        </div>
        <div className="header-actions">
          <label className="language-pill">
            <span>{t('language')}</span>
            <select value={locale} onChange={(e) => setLocale(e.target.value)}>
              <option value="en">{t('english')}</option>
              <option value="mn">{t('mongolian')}</option>
            </select>
          </label>
          <div className="user-pill">
            <div>
              <p className="user-name">{user?.name}</p>
              <p className="user-meta">{user?.email}</p>
            </div>
            <span className="role-badge">{getRoleLabel(user?.role, t)}</span>
          </div>
          <button className="btn-primary" onClick={logout}>{t('logout')}</button>
        </div>
      </header>
      <nav className="app-nav">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
          >
            {t(item.labelKey)}
          </NavLink>
        ))}
      </nav>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
