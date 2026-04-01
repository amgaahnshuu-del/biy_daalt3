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
      res.data.forEach((item) => { initial[item.id] = 1; });
      setQuantities(initial);
    });
  }, [selectedCompany]);

  const buy = async (productId) => {
    setMessage('');
    try {
      const quantity = Number(quantities[productId] || 1);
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
                <p className="muted">{t('stock')}: {product.stock}</p>
              </div>
              <div className="buy-row">
                <input
                  type="number"
                  min="1"
                  value={quantities[product.id] || 1}
                  onChange={(e) => setQuantities({ ...quantities, [product.id]: e.target.value })}
                />
                <button className="btn-primary" onClick={() => buy(product.id)}>{t('buy')}</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
