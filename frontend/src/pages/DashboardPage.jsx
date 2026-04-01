import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

const statConfig = {
  ADMIN: [
    { key: 'users', labelKey: 'users' },
    { key: 'agents', labelKey: 'agents' },
    { key: 'companies', labelKey: 'companies' },
    { key: 'products', labelKey: 'products' },
    { key: 'orders', labelKey: 'orders' },
    { key: 'revenue', labelKey: 'revenue', type: 'currency' },
    { key: 'complaints', labelKey: 'complaints' },
    { key: 'avgOrderValue', labelKey: 'avgOrderValue', type: 'currency' },
    { key: 'conversionRate', labelKey: 'conversionRate', type: 'percent' },
    { key: 'wonDealValue', labelKey: 'wonDealValue', type: 'currency' },
    { key: 'pipelineConversionRate', labelKey: 'pipelineConversionRate', type: 'percent' },
    { key: 'upcomingDeadlines', labelKey: 'upcomingDeadlines', type: 'number' },
    { key: 'avgResolutionTimeHours', labelKey: 'avgResolutionTime', type: 'number' },
  ],
  AGENT: [
    { key: 'users', labelKey: 'users' },
    { key: 'companies', labelKey: 'companies' },
    { key: 'complaintsOpen', labelKey: 'openComplaints' },
    { key: 'complaintsTotal', labelKey: 'allComplaints' },
    { key: 'avgResolutionTimeHours', labelKey: 'avgResolutionTime', type: 'number' },
  ],
  COMPANY: [
    { key: 'products', labelKey: 'products' },
    { key: 'activeProducts', labelKey: 'activeProducts' },
    { key: 'orders', labelKey: 'orders' },
    { key: 'revenue', labelKey: 'revenue', type: 'currency' },
    { key: 'complaints', labelKey: 'complaints' },
    { key: 'avgOrderValue', labelKey: 'avgOrderValue', type: 'currency' },
    { key: 'wonDealValue', labelKey: 'wonDealValue', type: 'currency' },
    { key: 'pipelineConversionRate', labelKey: 'pipelineConversionRate', type: 'percent' },
    { key: 'upcomingDeadlines', labelKey: 'upcomingDeadlines', type: 'number' },
  ],
  USER: [
    { key: 'orders', labelKey: 'orders' },
    { key: 'spent', labelKey: 'totalSpent', type: 'currency' },
    { key: 'companies', labelKey: 'companies' },
    { key: 'avgOrderValue', labelKey: 'avgOrderValue', type: 'currency' },
    { key: 'wonDealValue', labelKey: 'wonDealValue', type: 'currency' },
    { key: 'pipelineConversionRate', labelKey: 'pipelineConversionRate', type: 'percent' },
    { key: 'upcomingDeadlines', labelKey: 'upcomingDeadlines', type: 'number' },
  ],
};

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export default function DashboardPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/dashboard/summary').then((res) => setData(res.data));
  }, []);

  const stats = useMemo(() => {
    if (!data) return [];
    const config = statConfig[user?.role] || [];
    return config.map((item) => ({
      ...item,
      value: data.stats?.[item.key] ?? 0,
    }));
  }, [data, user?.role]);

  if (!data) return <div className="page">{t('loading')}</div>;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">{t('overview')}</p>
          <h2 className="page-title">{t('dashboard')}</h2>
          <p className="page-subtitle">{t('dashboardSubtitle')}</p>
        </div>
        {data.company?.name && <span className="pill">{t('companyLabel')}: {data.company.name}</span>}
      </div>

      <div className="stat-grid">
        {stats.map((stat) => (
          <div key={stat.key} className="card stat-card">
            <p>{t(stat.labelKey)}</p>
            <h3>
              {stat.type === 'currency'
                ? currency.format(stat.value || 0)
                : stat.type === 'percent'
                  ? `${stat.value || 0}%`
                  : stat.value}
            </h3>
          </div>
        ))}
      </div>

      {data.recentOrders && (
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
                  <p className="row-subtitle">
                    {order.user?.name ? `${order.user.name} · ` : ''}
                    {order.items?.length || 0} {t('items')}
                  </p>
                </div>
                <div className="row-meta">
                  <span className="pill">{order.status}</span>
                  <span>{currency.format(order.total || 0)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {data.recentComplaints && (
        <div className="card section">
          <div className="section-header">
            <h3>{t('recentComplaints')}</h3>
            <span className="muted">{data.recentComplaints.length} {t('latest')}</span>
          </div>
          <div className="list">
            {data.recentComplaints.map((complaint) => (
              <div key={complaint.id} className="list-row">
                <div>
                  <p className="row-title">{complaint.subject}</p>
                  <p className="row-subtitle">
                    {complaint.createdBy?.name} · {complaint.company?.name || 'General'}
                  </p>
                </div>
                <div className="row-meta">
                  <span className="pill">{complaint.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
