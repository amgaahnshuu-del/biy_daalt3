import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useLanguage } from '../context/LanguageContext';

export default function NotificationsPage() {
  const { t } = useLanguage();
  const [items, setItems] = useState([]);

  const load = () => api.get('/notifications').then((res) => setItems(res.data));

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id) => {
    await api.patch(`/notifications/${id}/read`);
    load();
  };

  const markAll = async () => {
    await api.patch('/notifications/read-all');
    load();
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">{t('notifications')}</p>
          <h2 className="page-title">{t('notifications')}</h2>
          <p className="page-subtitle">{t('recentActivity')}</p>
        </div>
        <button className="btn-secondary" onClick={markAll}>{t('markAllRead')}</button>
      </div>

      <div className="card section">
        <div className="list">
          {items.length === 0 && <p className="muted">{t('noNotifications')}</p>}
          {items.map((item) => (
            <div key={item.id} className="list-row">
              <div>
                <p className="row-title">{item.title}</p>
                <p className="row-subtitle">{item.message}</p>
              </div>
              <div className="row-meta">
                <span className="muted">{new Date(item.createdAt).toLocaleString()}</span>
                {!item.readAt && (
                  <button className="btn-secondary" type="button" onClick={() => markRead(item.id)}>
                    {t('markRead')}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
