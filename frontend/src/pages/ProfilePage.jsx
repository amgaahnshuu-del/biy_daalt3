import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { isCompanyRole, ROLE } from '../utils/roles';

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export default function ProfilePage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!user?.role) return;
    if (user.role === ROLE.USER) {
      api.get(`/users/${user.id}/profile`).then((res) => setData({ type: 'user', ...res.data }));
    } else if (isCompanyRole(user.role)) {
      api.get('/companies/me/profile').then((res) => setData({ type: 'company', ...res.data }));
    } else {
      setData({ type: 'staff' });
    }
  }, [user?.role, user?.id]);

  if (!data) return <div className="page">{t('loading')}</div>;

  if (data.type === 'staff') {
    return (
      <div className="page">
        <div className="card">{t('directorySubtitle')}</div>
      </div>
    );
  }

  if (data.type === 'user') {
    return (
      <div className="page">
        <div className="page-header">
          <div>
            <p className="eyebrow">{t('profile')}</p>
            <h2 className="page-title">{t('customerProfile')}</h2>
            <p className="page-subtitle">{data.user.name} · {data.user.email}</p>
          </div>
        </div>

        <div className="stat-grid">
          <div className="card stat-card">
            <p>{t('orders')}</p>
            <h3>{data.stats.orders}</h3>
          </div>
          <div className="card stat-card">
            <p>{t('totalSpent')}</p>
            <h3>{currency.format(data.stats.spent || 0)}</h3>
          </div>
          <div className="card stat-card">
            <p>{t('complaints')}</p>
            <h3>{data.stats.complaints}</h3>
          </div>
        </div>

        <div className="card section">
          <div className="section-header">
            <h3>{t('recentOrders')}</h3>
            <span className="muted">{data.recentOrders.length} {t('latest')}</span>
          </div>
          <div className="list">
            {data.recentOrders.map((order) => (
              <div key={order.id} className="list-row">
                <div>
                  <p className="row-title">{t('orders')} #{order.id.slice(0, 6)}</p>
                  <p className="row-subtitle">{new Date(order.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="row-meta">
                  <span className="pill">{order.status}</span>
                  <span>{currency.format(order.total || 0)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card section">
          <div className="section-header">
            <h3>{t('complaints')}</h3>
            <span className="muted">{data.recentComplaints.length} {t('latest')}</span>
          </div>
          <div className="list">
            {data.recentComplaints.map((complaint) => (
              <div key={complaint.id} className="list-row">
                <div>
                  <p className="row-title">{complaint.subject}</p>
                  <p className="row-subtitle">{complaint.status}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">{t('profile')}</p>
          <h2 className="page-title">{t('companyProfile')}</h2>
          <p className="page-subtitle">{data.company.name}</p>
        </div>
      </div>

      <div className="stat-grid">
        <div className="card stat-card">
          <p>{t('orders')}</p>
          <h3>{data.stats.orders}</h3>
        </div>
        <div className="card stat-card">
          <p>{t('totalRevenue')}</p>
          <h3>{currency.format(data.stats.revenue || 0)}</h3>
        </div>
        <div className="card stat-card">
          <p>{t('products')}</p>
          <h3>{data.stats.products}</h3>
        </div>
      </div>

      <div className="card section">
        <div className="section-header">
          <h3>{t('topProducts')}</h3>
        </div>
        <div className="list">
          {data.topProducts.map((item) => (
            <div key={item.productId} className="list-row">
              <p className="row-title">{item.name}</p>
              <span className="pill">{currency.format(item.revenue)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card section">
        <div className="section-header">
          <h3>{t('dailySales')}</h3>
        </div>
        <div className="list">
          {(data.dailySales || []).map((day) => (
            <div key={day.date} className="list-row">
              <p className="row-title">{day.date}</p>
              <span className="pill">{currency.format(day.value)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card section">
        <div className="section-header">
          <h3>{t('orderFunnel')}</h3>
        </div>
        <div className="list">
          {Object.entries(data.funnel || {}).map(([status, count]) => (
            <div key={status} className="list-row">
              <p className="row-title">{status}</p>
              <span className="pill">{count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
