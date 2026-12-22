
const CUSTOM_STOREFRONT_DOMAINS = {
  'cocoamiora.com': {
    subdomain: 'amiora',
    slug: 'amiora',
    storeId: 45,
  },
  'www.cocoamiora.com': {
    subdomain: 'amiora',
    slug: 'amiora',
    storeId: 45,
  },
  'annafibabyshop.com': {
    subdomain: 'an-nafi-baby-shop',
    slug: 'an-nafi-baby-shop',
    storeId: 46,
  },
  'www.annafibabyshop.com': {
    subdomain: 'an-nafi-baby-shop',
    slug: 'an-nafi-baby-shop',
    storeId: 46,
  },
};

export const getCustomStorefrontConfig = (hostname) => {
  const host = (hostname || window.location.hostname).toLowerCase();
  return CUSTOM_STOREFRONT_DOMAINS[host] || null;
};

export const getStorefrontSubdomain = (hostname) => {
  const host = (hostname || window.location.hostname).toLowerCase();

  const customStore = getCustomStorefrontConfig(host);

  if (customStore) {
    return customStore.subdomain;
  }

  const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
  const mainDomains = [
    'localhost',
    'toastkart.com',
    'www.toastkart.com',
    '127.0.0.1',
  ];

  if (isIp || mainDomains.includes(host)) {
    return null;
  }

  const parts = host.split('.');

  if (parts.length >= 2) {
    if (parts[0] === 'www' && parts.length >= 3) {
      if (parts[1] === 'toastkart') return null;
      return parts[1];
    }

    if (parts[0] !== 'www') {
      return parts[0];
    }
  }

  return null;
};

export const getStorefrontBasePath = () => {
  const path = window.location.pathname;

  if (path.startsWith('/store/')) {
    return `/store/${path.split('/')[2]}`;
  }

  const customStore = getCustomStorefrontConfig();

  if (customStore) {
    return `/store/${customStore.slug}`;
  }

  return '/storefront';
};
