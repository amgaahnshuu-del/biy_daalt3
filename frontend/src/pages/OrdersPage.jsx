import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { COMPANY_MANAGER_ROLES, ROLE } from '../utils/roles';

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const statusOptions = [
  'PENDING',
  'PAYMENT_PENDING',
  'PAYMENT_FAILED',
  'PAID',
  'SHIPPING',
  'DELIVERED',
  'REFUND_PENDING',
  'REFUNDED',
  'CANCELLED',
  'FULFILLED',
];

export default function OrdersPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [orders, setOrders] = useState([]);
  const [message, setMessage] = useState('');
  const [filters, setFilters] = useState({ q: '', status: '', dateFrom: '', dateTo: '' });

  const load = () => {
    const params = {
      ...(filters.q ? { q: filters.q } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.dateFrom ? { dateFrom: filters.dateFrom } : {}),
      ...(filters.dateTo ? { dateTo: filters.dateTo } : {}),
    };
    api.get('/orders', { params }).then((res) => setOrders(res.data));
  };

  useEffect(() => {
    load();
  }, []);

  const canUpdate = user?.role === ROLE.ADMIN || COMPANY_MANAGER_ROLES.includes(user?.role);

  const updateStatus = async (id, status, statusNote) => {
    setMessage('');
    try {
      await api.patch(`/orders/${id}/status`, { status, statusNote });
      load();
      setMessage(t('orderUpdated'));
    } catch (err) {
      setMessage(err?.response?.data?.message || 'Update failed.');
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">{t('transactions')}</p>
          <h2 className="page-title">{t('orders')}</h2>
          <p className="page-subtitle">{t('ordersSubtitle')}</p>
        </div>
      </div>

      <div className="card section">
        <div className="grid form-grid">
          <input
            placeholder={t('search')}
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
          />
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">{t('status')}</option>
            {statusOptions.map((status) => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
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

      {message && <div className="notice">{message}</div>}

      <div className="card section">
        <div className="list">
          {orders.map((order) => (
            <div key={order.id} className="order-card">
              <div className="order-header">
                <div>
                  <p className="row-title">{t('orders')} #{order.id.slice(0, 6)}</p>
                  <p className="row-subtitle">
                    {order.user?.name ? `${order.user.name} · ` : ''}
                    {new Date(order.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="row-meta">
                  <span className="pill">{order.status}</span>
                  <span>{currency.format(order.total || 0)}</span>
                </div>
              </div>

              <div className="order-items">
                {order.items.map((item) => (
                  <div key={item.id} className="order-item">
                  <div>
                    <p className="row-title">{item.product?.name}</p>
                    <p className="row-subtitle">{item.product?.company?.name}</p>
                  </div>
                  <div className="row-meta">
                    <span>{t('qty')} {item.quantity}</span>
                    <span>{currency.format(item.subtotal)}</span>
                  </div>
                </div>
              ))}
            </div>

              {canUpdate && (
                <div className="order-actions">
                  <label>
                    {t('status')}
                    <select
                      value={order.status}
                      onChange={(e) => updateStatus(order.id, e.target.value, order.statusNote)}
                    >
                      {statusOptions.map((status) => (
                        <option key={status} value={status}>{status}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t('statusNote')}
                    <input
                      value={order.statusNote || ''}
                      placeholder={t('statusNotePlaceholder')}
                      onChange={(e) => {
                        const next = orders.map((item) => (
                          item.id === order.id ? { ...item, statusNote: e.target.value } : item
                        ));
                        setOrders(next);
                      }}
                      onBlur={(e) => updateStatus(order.id, order.status, e.target.value)}
                    />
                  </label>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
