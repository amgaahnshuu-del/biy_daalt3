import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function MarketplacePage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [companies, setCompanies] = useState([]);
  const [products, setProducts] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState('all');
  const [quantities, setQuantities] = useState({});
  const [message, setMessage] = useState('');

  useEffect(() => {
    api.get('/companies').then((res) => setCompanies(res.data));
  }, []);

  useEffect(() => {
    const params = selectedCompany === 'all' ? {} : { companyId: selectedCompany };
    api.get('/products', { params }).then((res) => {
      setProducts(res.data);
      const initial = {};
      res.data.forEach((item) => { initial[item.id] = item.stock > 0 ? 1 : 0; });
      setQuantities(initial);
    });
  }, [selectedCompany]);

  const buy = async (productId) => {
    setMessage('');
    try {
      const product = products.find((item) => item.id === productId);
      const stock = product?.stock ?? 0;
      const quantity = Number(quantities[productId] || 0);
      if (!product || stock <= 0 || quantity < 1 || quantity > stock) {
        setMessage(t('outOfStock'));
        return;
      }
      await api.post('/orders', { items: [{ productId, quantity }] });
      setMessage(t('orderPlaced'));
    } catch (err) {
      setMessage(err?.response?.data?.message || t('orderFailed'));
    }
  };

  if (user?.role !== 'USER') {
    return (
      <div className="page">
        <div className="card">{t('marketplaceOnly')}</div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">{t('browseCompanies')}</p>
          <h2 className="page-title">{t('marketplace')}</h2>
          <p className="page-subtitle">{t('marketplaceSubtitle')}</p>
        </div>
        <select value={selectedCompany} onChange={(e) => setSelectedCompany(e.target.value)}>
          <option value="all">{t('allCompanies')}</option>
          {companies.map((company) => (
            <option key={company.id} value={company.id}>{company.name}</option>
          ))}
        </select>
      </div>

      {message && <div className="notice">{message}</div>}

      <div className="grid cards-3">
        {products.map((product) => (
          <div key={product.id} className="card product-card">
            <div>
              <p className="eyebrow">{product.company?.name}</p>
              <h3 className="card-title">{product.name}</h3>
              <p className="muted">{product.description || t('noDescription')}</p>
            </div>
            <div className="product-footer">
              <div>
                <p className="price">${product.price}</p>
                <p className="muted">
                  {t('stock')}: {product.stock} {product.stock <= 0 ? `· ${t('outOfStock')}` : ''}
                </p>
              </div>
              <div className="buy-row">
                <input
                  type="number"
                  min={product.stock > 0 ? '1' : '0'}
                  max={product.stock}
                  disabled={product.stock <= 0}
                  value={quantities[product.id] ?? 0}
                  onChange={(e) => {
                    const raw = Number(e.target.value || 0);
                    const next = product.stock > 0
                      ? Math.max(1, Math.min(raw, product.stock))
                      : 0;
                    setQuantities({ ...quantities, [product.id]: next });
                  }}
                />
                <button
                  className="btn-primary"
                  onClick={() => buy(product.id)}
                  disabled={product.stock <= 0 || (quantities[product.id] || 0) > product.stock}
                >
                  {t('buy')}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
