import { useEffect, useState } from 'react';
import Header from './components/Header.jsx';
import HomePage from './pages/HomePage.jsx';
import ComparePage from './pages/ComparePage.jsx';
import BasketPage from './pages/BasketPage.jsx';
import IngestionPage from './pages/IngestionPage.jsx';
import ProductsPage from './pages/ProductsPage.jsx';
import ProductDetailsPage from './pages/ProductDetailsPage.jsx';
import Footer from './components/Footer.jsx';

export default function App() {
  const hashToPage = {
    '/': 'home',
    '/home': 'home',
    '/products': 'products',
    '/product-details': 'product-details',
    '/compare': 'compare',
    '/basket': 'basket',
    '/ingestion': 'ingestion'
  };

  const pageToHash = {
    home: '#/home',
    products: '#/products',
    'product-details': '#/product-details',
    compare: '#/compare',
    basket: '#/basket',
    ingestion: '#/ingestion'
  };

  function parseHash() {
    const raw = window.location.hash || '#/home';
    const clean = raw.startsWith('#') ? raw.slice(1) : raw;
    const [pathRaw, queryRaw = ''] = clean.split('?');
    const path = pathRaw || '/home';
    const params = new URLSearchParams(queryRaw);
    return { page: hashToPage[path] || 'home', params };
  }

  const [page, setPage] = useState(() => parseHash().page);
  const [productSearch, setProductSearch] = useState(() => parseHash().params.get('q') || '');
  const [selectedProduct, setSelectedProduct] = useState(() => {
    try {
      const raw = window.sessionStorage.getItem('selectedProduct');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const isHome = page === 'home';

  function goTo(nextPage, options = {}) {
    setPage(nextPage);
    const nextHashBase = pageToHash[nextPage] || '#/home';
    const q = typeof options.search === 'string' ? options.search.trim() : '';
    const nextHash =
      nextPage === 'products' && q
        ? `${nextHashBase}?q=${encodeURIComponent(q)}`
        : nextHashBase;
    if (window.location.hash !== nextHash) window.location.hash = nextHash;
  }

  function openProductDetails(product) {
    setSelectedProduct(product);
    goTo('product-details');
  }

  useEffect(() => {
    function onHashChange() {
      const parsed = parseHash();
      setPage(parsed.page);
      setProductSearch(parsed.params.get('q') || '');
    }

    window.addEventListener('hashchange', onHashChange);
    if (!window.location.hash) window.location.hash = '#/home';
    else onHashChange();

    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    try {
      if (selectedProduct) window.sessionStorage.setItem('selectedProduct', JSON.stringify(selectedProduct));
      else window.sessionStorage.removeItem('selectedProduct');
    } catch {
      // ignore sessionStorage failures
    }
  }, [selectedProduct]);

  useEffect(() => {
    if (page === 'product-details' && !selectedProduct) {
      goTo('products');
    }
  }, [page, selectedProduct]);

  return (
    <div className="flex min-h-screen flex-col min-w-full">
      <Header
        page={page}
        setPage={goTo}
        productSearch={productSearch}
        onSearchSubmit={(value) => {
          const q = String(value || '').trim();
          setProductSearch(q);
          goTo('products', { search: q });
        }}
        onOpenProduct={openProductDetails}
      />

      <div className="flex-1 w-full">
        {isHome && <HomePage onGoCompare={() => goTo('compare')} onGoBasket={() => goTo('basket')} />}
        {page === 'products' && <ProductsPage onOpenProduct={openProductDetails} externalSearch={productSearch} />}
        {page === 'product-details' && <ProductDetailsPage product={selectedProduct} onBack={() => goTo('products')} />}
        {page === 'compare' && <ComparePage />}
        {page === 'basket' && <BasketPage />}
        {page === 'ingestion' && <IngestionPage />}
      </div>

      <Footer />
    </div>
  );
}
export function AppWrapper() {
  return (
    <div className="min-h-screen">
      <App />
    </div>
  );
}
