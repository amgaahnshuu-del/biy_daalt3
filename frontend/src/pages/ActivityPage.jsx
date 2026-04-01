import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';

export default function ActivityPage() {
  const { t } = useLanguage();
  const [items, setItems] = useState([]);
  const [filters, setFilters] = useState({ q: '', entityType: '', dateFrom: '', dateTo: '' });

  const load = () => {
    const params = {
      ...(filters.q ? { q: filters.q } : {}),
      ...(filters.entityType ? { entityType: filters.entityType } : {}),
      ...(filters.dateFrom ? { dateFrom: filters.dateFrom } : {}),
      ...(filters.dateTo ? { dateTo: filters.dateTo } : {}),
    };
    api.get('/activity', { params }).then((res) => setItems(res.data));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">{t('recentActivity')}</p>
          <h2 className="page-title">{t('activityLog')}</h2>
          <p className="page-subtitle">{t('recentActivity')}</p>
        </div>
      </div>

      <div className="card section">
        <div className="grid form-grid">
          <input
            placeholder={t('search')}
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
          />
          <input
            placeholder={t('entity')}
            value={filters.entityType}
            onChange={(e) => setFilters({ ...filters, entityType: e.target.value })}
          />
          <input
            type="date"
            value={filters.dateFrom}
            onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
          />
          <input
            type="date"
            value={filters.dateTo}
            onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
          />
          <button className="btn-primary" type="button" onClick={load}>{t('search')}</button>
        </div>
      </div>

      <div className="card section">
        <div className="list">
          {items.map((item) => (
            <div key={item.id} className="list-row">
              <div>
                <p className="row-title">{item.action}</p>
                <p className="row-subtitle">
                  {item.user?.name ? `${item.user.name} · ` : ''}
                  {item.message || item.entityType}
                </p>
              </div>
              <div className="row-meta">
                <span className="pill">{item.entityType}</span>
                <span className="muted">{new Date(item.createdAt).toLocaleString()}</span>
              </div>
            </div>
          ))}
          {items.length === 0 && <p className="muted">{t('noNotifications')}</p>}
        </div>
      </div>
    </div>
  );
}
