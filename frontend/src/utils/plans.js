export const MONTHLY_PLANS = [
  {
    id: 'basic',
    name: 'Basic',
    price: 799,
    priceFormatted: '₹799',
    period: '/month',
    displayPrice: '₹799/month',
    tagline: 'Perfect for getting started',
    popular: false,
    features: [
      'Online Store',
      'Toastkart Subdomain',
      'Up to 50 Products',
      'Order Management',
      'Payment Integration',
      'WhatsApp Integration',
      'Email Support',
    ],
  },
  {
    id: 'growth',
    name: 'Growth',
    price: 999,
    priceFormatted: '₹999',
    period: '/month',
    displayPrice: '₹999/month',
    tagline: 'Best for growing businesses',
    popular: true,
    features: [
      'Online Store',
      'Custom Domain Support',
      'Up to 200 Products',
      'Order Management',
      'Payment Integration',
      'WhatsApp Integration',
      'Email Support',
      'Basic SEO Tools',
      'Priority Support',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 1999,
    priceFormatted: '₹1,999',
    period: '/month',
    displayPrice: '₹1,999/month',
    tagline: 'For established businesses',
    popular: false,
    features: [
      'Online Store',
      'Custom Domain',
      'Unlimited Products',
      'Order Management',
      'Payment Integration',
      'WhatsApp Integration',
      'Advanced Customization',
      'SEO & Marketing Tools',
      'Priority Support',
    ],
  },
];

export const getPlanById = (planId) => {
  const key = String(planId || 'basic').toLowerCase();
  return MONTHLY_PLANS.find((p) => p.id === key) || MONTHLY_PLANS[0];
};

export const formatTrialRemaining = (trialEndsAt) => {
  if (!trialEndsAt) {
    return { expired: true, days: 0, hours: 0, minutes: 0, text: '0 hours' };
  }

  const endMs = new Date(trialEndsAt).getTime();
  const diffMs = endMs - Date.now();

  if (Number.isNaN(endMs) || diffMs <= 0) {
    return { expired: true, days: 0, hours: 0, minutes: 0, text: '0 hours' };
  }

  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  const parts = [];
  if (days > 0) parts.push(`${days} ${days === 1 ? 'day' : 'days'}`);
  if (hours > 0 || days > 0) parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`);
  if (days === 0 && hours === 0) parts.push(`${Math.max(1, minutes)} ${minutes === 1 ? 'minute' : 'minutes'}`);

  return {
    expired: false,
    days,
    hours,
    minutes,
    text: parts.join(' and '),
  };
};

