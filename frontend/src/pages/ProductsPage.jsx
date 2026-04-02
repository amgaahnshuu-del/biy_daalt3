import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { isCompanyRole } from '../utils/roles';

export default function ProductsPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [products, setProducts] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [form, setForm] = useState({ name: '', description: '', price: '', stock: '', threshold: '' });
  const [message, setMessage] = useState('');

  const load = () => {
    api.get('/products', { params: { scope: 'mine', includeInactive: true } })
      .then((res) => {
        setProducts(res.data);
        const initial = {};
        res.data.forEach((item) => {
          initial[item.id] = {
            price: item.price,
            stock: item.stock,
            isActive: item.isActive,
            lowStockThreshold: item.lowStockThreshold ?? 5,
          };
        });
        setDrafts(initial);
      });
  };

  useEffect(() => {
    if (isCompanyRole(user?.role)) load();
  }, [user?.role]);

  const createProduct = async (e) => {
    e.preventDefault();
    setMessage('');
    try {
      await api.post('/products', {
        name: form.name,
        description: form.description || undefined,
        price: Number(form.price),
        stock: Number(form.stock),
        lowStockThreshold: form.threshold ? Number(form.threshold) : undefined,
      });
      setForm({ name: '', description: '', price: '', stock: '', threshold: '' });
      load();
      setMessage(t('productCreated'));
    } catch (err) {
      setMessage(err?.response?.data?.message || 'Failed to create product.');
    }
  };

  const updateProduct = async (id) => {
    setMessage('');
    try {
      const draft = drafts[id];
      await api.patch(`/products/${id}`, {
        price: Number(draft.price),
        stock: Number(draft.stock),
        isActive: Boolean(draft.isActive),
        lowStockThreshold: Number(draft.lowStockThreshold),
      });
      load();
      setMessage(t('productUpdated'));
    } catch (err) {
      setMessage(err?.response?.data?.message || 'Update failed.');
    }
  };

  const removeProduct = async (id) => {
    setMessage('');
    try {
      await api.delete(`/products/${id}`);
      load();
      setMessage(t('productRemoved'));
    } catch (err) {
      setMessage(err?.response?.data?.message || 'Delete failed.');
    }
  };

  if (!isCompanyRole(user?.role)) {
    return (
      <div className="page">
        <div className="card">{t('productManagementOnly')}</div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">{t('companyCatalog')}</p>
          <h2 className="page-title">{t('products')}</h2>
          <p className="page-subtitle">{t('productsSubtitle')}</p>
        </div>
      </div>

      <div className="card section">
        <h3>{t('createNewProduct')}</h3>
        <form className="grid form-grid" onSubmit={createProduct}>
          <input
            placeholder={t('productName')}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <input
            type="number"
            min="0"
            placeholder={t('price')}
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            required
          />
          <input
            type="number"
            min="0"
            placeholder={t('stock')}
            value={form.stock}
            onChange={(e) => setForm({ ...form, stock: e.target.value })}
            required
          />
          <input
            type="number"
            min="0"
            placeholder={t('lowStockThreshold')}
            value={form.threshold}
            onChange={(e) => setForm({ ...form, threshold: e.target.value })}
          />
          <textarea
            placeholder={t('description')}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={2}
          />
          <button className="btn-primary" type="submit">{t('createProduct')}</button>
        </form>
      </div>

      {message && <div className="notice">{message}</div>}

      <div className="grid cards-3">
        {products.map((product) => (
          <div key={product.id} className="card product-card">
            <div>
              <p className="eyebrow">{product.isActive ? t('active') : t('inactive')}</p>
              <h3 className="card-title">{product.name}</h3>
              <p className="muted">{product.description || t('noDescription')}</p>
            </div>
            <div className="product-footer">
              <div className="inline-form">
                <label>
                  {t('price')}
                  <input
                    type="number"
                    min="0"
                    value={drafts[product.id]?.price ?? product.price}
                    onChange={(e) => setDrafts({ ...drafts, [product.id]: { ...drafts[product.id], price: e.target.value } })}
                  />
                </label>
                <label>
                  {t('stock')}
                  <input
                    type="number"
                    min="0"
                    value={drafts[product.id]?.stock ?? product.stock}
                    onChange={(e) => setDrafts({ ...drafts, [product.id]: { ...drafts[product.id], stock: e.target.value } })}
                  />
                </label>
                <label>
                  {t('threshold')}
                  <input
                    type="number"
                    min="0"
                    value={drafts[product.id]?.lowStockThreshold ?? product.lowStockThreshold ?? 5}
                    onChange={(e) => setDrafts({ ...drafts, [product.id]: { ...drafts[product.id], lowStockThreshold: e.target.value } })}
                  />
                </label>
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={drafts[product.id]?.isActive ?? product.isActive}
                    onChange={(e) => setDrafts({ ...drafts, [product.id]: { ...drafts[product.id], isActive: e.target.checked } })}
                  />
                  {t('active')}
                </label>
              </div>
              <div className="action-row">
                <button className="btn-primary" onClick={() => updateProduct(product.id)}>{t('save')}</button>
                <button className="btn-secondary" onClick={() => removeProduct(product.id)}>{t('delete')}</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
