import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useStorefrontCart } from '../../context/StorefrontCartContext';
import { useStorefrontAuth } from '../../context/StorefrontAuthContext';
import { normalizeProductImage } from '../../utils/imageUtils';

export default function PaymentGateway() {
  const navigate = useNavigate();
  const location = useLocation();
  const { cartItems, cartTotal, clearCart, storeId } = useStorefrontCart();
  const { user } = useStorefrontAuth();

  const shippingData = location.state?.shippingData;
  const queryParams = new URLSearchParams(location.search);
  const phonePeOrderParam = queryParams.get('phonepe_order');
  const orderIdParam = queryParams.get('order_id');

  const getBasePath = () => {
    const p = window.location.pathname;
    if (p.startsWith('/store/')) return `/store/${p.split('/')[2]}`;
    return '/storefront';
  };
  const basePath = getBasePath();
  const isCocoAmiora = basePath === '/store/amiora' || Number(storeId) === 86;

  const [paymentMethod, setPaymentMethod] = useState(
    shippingData?.paymentMethod === 'cod' ? 'cod' : (isCocoAmiora ? 'phonepe' : 'upi')
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [isRazorpayLoaded, setIsRazorpayLoaded] = useState(false);
  const [phonePeChecking, setPhonePeChecking] = useState(Boolean(phonePeOrderParam));
  const [phonePeResult, setPhonePeResult] = useState(null);
  const [phonePeError, setPhonePeError] = useState('');

  const syncVerifiedOrderToLocal = (verifiedOrder) => {
    if (!verifiedOrder || String(verifiedOrder.payment_status || '').toUpperCase() !== 'PAID') return;
    try {
      const existing = JSON.parse(localStorage.getItem('aureum_owner_orders') || '[]');
      const orderNum = verifiedOrder.order_number || `#ORD-${1000 + Number(verifiedOrder.id)}`;
      const filtered = existing.filter(
        (o) =>
          String(o.backend_id || '') !== String(verifiedOrder.id) &&
          String(o.order_number || o.id || '') !== String(orderNum)
      );
      filtered.unshift({
        id: orderNum,
        backend_id: verifiedOrder.id,
        order_number: orderNum,
        store_id: verifiedOrder.store_id,
        customer: verifiedOrder.customer_name || 'Customer',
        email: verifiedOrder.customer_email || '',
        shipping_address: verifiedOrder.shipping_address || '',
        total: Number(verifiedOrder.total_amount || 0).toFixed(2),
        total_amount: Number(verifiedOrder.total_amount || 0).toFixed(2),
        status: verifiedOrder.status || 'Pending',
        payment_method: verifiedOrder.payment_method || 'phonepe',
        payment_gateway: verifiedOrder.payment_gateway || 'PhonePe',
        payment_status: verifiedOrder.payment_status,
        phonepe_transaction_id: verifiedOrder.phonepe_transaction_id || null,
        merchant_order_id: verifiedOrder.merchant_order_id || null,
        date: verifiedOrder.created_at || new Date().toISOString(),
        items: Array.isArray(verifiedOrder.items) ? verifiedOrder.items : [],
      });
      localStorage.setItem('aureum_owner_orders', JSON.stringify(filtered));
    } catch (e) { }
  };

  const verifyPhonePeOrderStatus = async (merchantOrderId) => {
    if (!merchantOrderId) return;
    setPhonePeChecking(true);
    setPhonePeError('');
    try {
      const { default: api } = await import('../../api/axios');
      const res = await api.get(`/payments/phonepe/status/${encodeURIComponent(merchantOrderId)}`);
      setPhonePeResult(res.data);
      if (
        res.data?.success === true &&
        String(res.data?.payment_status || '').toUpperCase() === 'PAID' &&
        String(res.data?.order?.payment_status || '').toUpperCase() === 'PAID'
      ) {
        syncVerifiedOrderToLocal(res.data.order);
        clearCart();
      }
    } catch (err) {
      setPhonePeError(
        err?.response?.data?.message ||
        err?.message ||
        'Unable to verify PhonePe payment status right now. Please click Check Status to retry.'
      );
      if (err?.response?.data) {
        setPhonePeResult(err.response.data);
      }
    } finally {
      setPhonePeChecking(false);
    }
  };

  useEffect(() => {
    if (phonePeOrderParam && isCocoAmiora) {
      verifyPhonePeOrderStatus(phonePeOrderParam);
      return;
    }
    if (!shippingData && !orderSuccess && !phonePeOrderParam) {
      navigate(`${basePath}/checkout`);
    }
  }, [phonePeOrderParam, isCocoAmiora, shippingData, navigate, basePath, orderSuccess]);

  const handleRetryPhonePePayment = async () => {
    const retryOrderId = phonePeResult?.order_id || phonePeResult?.order?.id || orderIdParam;
    if (!retryOrderId) {
      navigate(`${basePath}/checkout`);
      return;
    }
    setIsSubmitting(true);
    setPhonePeError('');
    try {
      const { default: api } = await import('../../api/axios');
      const res = await api.post('/payments/phonepe/initiate', {
        store_id: isNaN(Number(storeId)) ? undefined : Number(storeId),
        store_slug: 'amiora',
        order_id: Number(retryOrderId),
        redirect_base_url: window.location.origin,
      });
      if (res.data?.success && res.data?.redirect_url) {
        window.location.href = res.data.redirect_url;
        return;
      }
      setPhonePeError(res.data?.message || 'Unable to restart PhonePe payment.');
    } catch (err) {
      setPhonePeError(err?.response?.data?.message || err?.message || 'Unable to restart PhonePe payment.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (phonePeOrderParam && isCocoAmiora) {
    const statusUpper = String(phonePeResult?.payment_status || '').toUpperCase();
    const isVerifiedPaid =
      phonePeResult?.success === true &&
      statusUpper === 'PAID' &&
      String(phonePeResult?.order?.payment_status || '').toUpperCase() === 'PAID';
    const isPending =
      statusUpper === 'PENDING' ||
      (statusUpper === 'PAID' && !isVerifiedPaid) ||
      (!phonePeResult && Boolean(phonePeOrderParam));
    const orderObj = phonePeResult?.order;
    const orderNum = phonePeResult?.order_number || orderObj?.order_number || (orderIdParam ? `#ORD-${1000 + Number(orderIdParam)}` : '');
    const amountDisplay = Number(phonePeResult?.amount || orderObj?.total_amount || 0).toFixed(2);

    return (
      <div className="storefront-container py-5">
        <div className="row justify-content-center">
          <div className="col-lg-6 col-md-8">
            <div className="bg-white rounded-4 shadow-sm border border-light p-4 p-md-5 text-center">
              {phonePeChecking ? (
                <>
                  <div className="spinner-border mb-3" style={{ color: '#5f259f', width: '3rem', height: '3rem' }} role="status" />
                  <h2 className="fs-4 fw-bold mb-2">Verifying PhonePe Payment</h2>
                  <p className="text-secondary mb-0">
                    Please wait while we confirm your payment status securely with PhonePe...
                  </p>
                </>
              ) : isVerifiedPaid ? (
                <>
                  <div className="mb-3 d-flex justify-content-center">
                    <div className="bg-success text-white rounded-circle d-flex align-items-center justify-content-center" style={{ width: 64, height: 64 }}>
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                        <polyline points="22 4 12 14.01 9 11.01"></polyline>
                      </svg>
                    </div>
                  </div>
                  <h2 className="fs-3 fw-bold mb-2">Order Confirmed &amp; Paid!</h2>
                  <div className="d-inline-flex align-items-center gap-2 px-3 py-1.5 rounded-pill mb-3" style={{ backgroundColor: '#f3e8ff', color: '#5f259f', fontWeight: 700, fontSize: '0.85rem' }}>
                    Paid via PhonePe
                  </div>
                  <div className="bg-light rounded-3 p-3 text-start mb-4 border">
                    <div className="d-flex justify-content-between py-1 fs-7">
                      <span className="text-secondary">Order Number</span>
                      <span className="fw-bold text-dark">{orderNum}</span>
                    </div>
                    <div className="d-flex justify-content-between py-1 fs-7">
                      <span className="text-secondary">Amount Paid</span>
                      <span className="fw-bold text-success">₹{amountDisplay}</span>
                    </div>
                    {phonePeResult?.phonepe_transaction_id && (
                      <div className="d-flex justify-content-between py-1 fs-7">
                        <span className="text-secondary">PhonePe Transaction ID</span>
                        <span className="fw-semibold text-dark">{phonePeResult.phonepe_transaction_id}</span>
                      </div>
                    )}
                    <div className="d-flex justify-content-between py-1 fs-7">
                      <span className="text-secondary">Merchant Order ID</span>
                      <span className="fw-semibold text-dark">{phonePeOrderParam}</span>
                    </div>
                  </div>
                  <p className="text-secondary fs-7 mb-4">
                    Thank you for shopping with AMIORA! Your payment has been verified and your order is being prepared.
                  </p>
                  <div className="d-flex justify-content-center gap-3 flex-wrap">
                    <button className="btn btn-outline-secondary px-4 py-2" onClick={() => navigate(`${basePath}/orders`)}>
                      View My Orders
                    </button>
                    <button className="btn text-white px-4 py-2 fw-semibold" style={{ backgroundColor: '#1a4d2e' }} onClick={() => navigate(basePath)}>
                      Continue Shopping
                    </button>
                  </div>
                </>
              ) : isPending ? (
                <>
                  <div className="mb-3 d-flex justify-content-center">
                    <div className="bg-warning-subtle text-warning rounded-circle d-flex align-items-center justify-content-center" style={{ width: 64, height: 64 }}>
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10"></circle>
                        <polyline points="12 6 12 12 16 14"></polyline>
                      </svg>
                    </div>
                  </div>
                  <h2 className="fs-3 fw-bold mb-2">Payment Pending</h2>
                  <p className="text-secondary mb-4">
                    Your PhonePe payment for order <strong>{orderNum || phonePeOrderParam}</strong> is still pending confirmation. If you completed the payment, click below to re-check status.
                  </p>
                  {phonePeError && <div className="alert alert-warning py-2 px-3 fs-8 mb-3">{phonePeError}</div>}
                  <div className="d-flex justify-content-center gap-2 flex-wrap">
                    <button
                      type="button"
                      className="btn text-white px-4 py-2 fw-semibold"
                      style={{ backgroundColor: '#5f259f' }}
                      onClick={() => verifyPhonePeOrderStatus(phonePeOrderParam)}
                      disabled={phonePeChecking}
                    >
                      Check Payment Status
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary px-4 py-2"
                      onClick={handleRetryPhonePePayment}
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? 'Redirecting...' : 'Retry PhonePe Payment'}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="mb-3 d-flex justify-content-center">
                    <div className="bg-danger-subtle text-danger rounded-circle d-flex align-items-center justify-content-center" style={{ width: 64, height: 64 }}>
                      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                        <circle cx="12" cy="12" r="10"></circle>
                        <line x1="15" y1="9" x2="9" y2="15"></line>
                        <line x1="9" y1="9" x2="15" y2="15"></line>
                      </svg>
                    </div>
                  </div>
                  <h2 className="fs-3 fw-bold mb-2">Payment Not Completed</h2>
                  <p className="text-secondary mb-3">
                    {phonePeResult?.message || 'Your PhonePe payment was failed or cancelled. Your order has not been charged.'}
                  </p>
                  {phonePeError && <div className="alert alert-danger py-2 px-3 fs-8 mb-3">{phonePeError}</div>}
                  <div className="d-flex justify-content-center gap-2 flex-wrap mt-3">
                    <button
                      type="button"
                      className="btn text-white px-4 py-2 fw-bold"
                      style={{ backgroundColor: '#5f259f' }}
                      onClick={handleRetryPhonePePayment}
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? 'Starting PhonePe...' : 'Retry PhonePe Payment'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary px-4 py-2"
                      onClick={() => navigate(`${basePath}/checkout`)}
                    >
                      Back to Checkout
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (cartItems.length === 0 && !orderSuccess) {
    return (
      <div className="storefront-container py-5 text-center">
        <h2>Your cart is empty</h2>
        <button className="btn btn-primary mt-3" onClick={() => navigate(basePath)}>
          Return to Store
        </button>
      </div>
    );
  }

  if (orderSuccess) {
    return (
      <div className="storefront-container py-5 text-center">
        <div className="py-5 bg-white rounded shadow-sm border border-light max-w-lg mx-auto px-4">
          <div className="mb-4 d-flex justify-content-center">
            <div className="bg-success text-white rounded-circle d-flex align-items-center justify-content-center" style={{ width: 64, height: 64 }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>
            </div>
          </div>
          <h2 className="fs-3 font-bold mb-2">Order Placed Successfully!</h2>
          {paymentMethod === 'cod' ? (
            <>
              <div className="badge bg-success-subtle text-success fs-7 mb-3 px-3 py-2 border border-success-subtle">
                Cash on Delivery
              </div>
              <p className="text-secondary mb-4">Your Cash on Delivery order has been confirmed. You will pay in cash upon receiving your package.</p>
            </>
          ) : (
            <p className="text-secondary mb-4">Your order has been confirmed.</p>
          )}
          <div className="d-flex justify-content-center gap-3">
            <button className="btn btn-outline-secondary px-4 py-2" onClick={() => navigate(`${basePath}/orders`)}>
              View Orders
            </button>
            <button className="btn btn-primary px-4 py-2" onClick={() => navigate(basePath)}>
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!shippingData) return null;

  const placeOrder = async () => {
    setIsSubmitting(true);

    const orderPayload = {
      store_id: storeId,
      customer_name: shippingData.firstName,
      customer_email: user?.email || 'guest@example.com',
      customer_phone: shippingData.phone,
      shipping_address: `${shippingData.address}, ${shippingData.city} - ${shippingData.zip}`,
      payment_method: paymentMethod,
      items: cartItems.map(item => ({
        product_id: item.id,
        product_name: item.name,
        price: item.price,
        quantity: item.quantity
      }))
    };

    let placedOrderNumber = '#ORD-' + (Math.floor(Math.random() * 9000) + 1000);
    let backendId = null;

    try {
      const { default: api } = await import('../../api/axios');
      try {
        const res = await api.post('/orders', orderPayload);
        if (res.data?.order_number) {
          placedOrderNumber = res.data.order_number;
        }
        if (res.data?.id) {
          backendId = res.data.id;
        }
      } catch (err) {
        console.warn("Backend API failed, continuing with local mock DB", err);
      }

      // Always save to local storage so device guests can see their orders
      try {
        const existing = JSON.parse(localStorage.getItem('aureum_owner_orders') || '[]');
        const mockOrder = {
          id: placedOrderNumber,
          backend_id: backendId,
          order_number: placedOrderNumber,
          store_id: storeId,
          customer: orderPayload.customer_name,
          email: orderPayload.customer_email,
          shipping_address: orderPayload.shipping_address,
          total: (isNaN(cartTotal) || cartTotal <= 0
            ? cartItems.reduce((acc, item) => acc + (parseFloat(String(item.price).replace(/[^0-9.]/g, '')) || 0) * (item.quantity || 1), 0)
            : cartTotal).toFixed(2),
          total_amount: (isNaN(cartTotal) || cartTotal <= 0
            ? cartItems.reduce((acc, item) => acc + (parseFloat(String(item.price).replace(/[^0-9.]/g, '')) || 0) * (item.quantity || 1), 0)
            : cartTotal).toFixed(2),
          status: 'Pending',
          payment_method: paymentMethod,
          date: new Date().toISOString(),
          items: cartItems.map(item => ({
            product_id: item.id,
            product_name: item.name,
            product: item,
            price: parseFloat(String(item.price).replace(/[^0-9.]/g, '')) || 0,
            quantity: item.quantity,
            image_url: item.image || item.image_url
          }))
        };
        existing.unshift(mockOrder);
        localStorage.setItem('aureum_owner_orders', JSON.stringify(existing));
      } catch (e) { }
    } catch (e) {
      console.error(e);
    }


    setIsSubmitting(false);
    setOrderSuccess(true);
    clearCart();
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    if (isCocoAmiora && paymentMethod === 'phonepe') {
      setIsSubmitting(true);
      setPhonePeError('');
      try {
        const { default: api } = await import('../../api/axios');
        const res = await api.post('/payments/phonepe/initiate', {
          store_id: isNaN(Number(storeId)) ? undefined : Number(storeId),
          store_slug: 'amiora',
          customer_name: shippingData.firstName,
          customer_email: user?.email || shippingData.email || undefined,
          customer_phone: shippingData.phone,
          shipping_address: `${shippingData.address}, ${shippingData.city} - ${shippingData.zip}`,
          redirect_base_url: window.location.origin,
          items: cartItems.map((item) => ({
            product_id: Number(item.id),
            quantity: Number(item.quantity) || 1,
          })),
        });
        if (res.data?.success && res.data?.redirect_url) {
          window.location.href = res.data.redirect_url;
          return;
        }
        setPhonePeError(res.data?.message || 'Unable to initiate PhonePe payment.');
      } catch (err) {
        setPhonePeError(err?.response?.data?.message || err?.message || 'PhonePe initiation failed.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
    await placeOrder();
  };

  const cocoSubtotal = Number(cartTotal || 0);
  const cocoTax = isCocoAmiora ? Math.round(cocoSubtotal * 0.05 * 100) / 100 : 0;
  const cocoTotal = Math.round((cocoSubtotal + cocoTax) * 100) / 100;

  return (
    <div className="storefront-container py-5">

      <div className="row justify-content-center">
        <div className="col-lg-6 col-md-8">
          <div className="bg-white rounded shadow-sm border border-light p-4">
            <h3 className="fs-5 fw-bold mb-4">Order Summary</h3>
            <div className="d-flex flex-column gap-3 mb-4">
              {cartItems.map((item, idx) => (
                <div key={idx} className="d-flex align-items-center gap-3">
                  <div style={{ width: 50, height: 50 }} className="bg-light border rounded overflow-hidden flex-shrink-0 position-relative">
                    <img src={normalizeProductImage(item.image || item.image_url, item.name)} alt={item.name} className="w-100 h-100 object-fit-cover" />
                    <span className="position-absolute top-0 end-0 badge bg-secondary rounded-circle" style={{ transform: 'translate(25%, -25%)' }}>
                      {item.quantity}
                    </span>
                  </div>
                  <div className="flex-grow-1">
                    <div className="fs-7 fw-bold">{item.name}</div>
                    {item.selectedSize && (
                      <div className="fs-8 text-secondary mt-1">Size: {item.selectedSize}</div>
                    )}
                    {item.selectedColor && (
                      <div className="fs-8 text-secondary mt-1 text-capitalize">Color: {item.selectedColor}</div>
                    )}
                  </div>
                  <div className="fs-7 fw-semibold">
                    ₹{(Number(item.price) * item.quantity).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>

            <div className="border-top pt-3 mb-3">
              <div className="d-flex justify-content-between mb-2 fs-7 text-secondary">
                <span>Subtotal</span>
                <span>₹{cocoSubtotal.toFixed(2)}</span>
              </div>
              {isCocoAmiora && (
                <div className="d-flex justify-content-between mb-2 fs-7 text-secondary">
                  <span>GST / Tax (5%)</span>
                  <span>₹{cocoTax.toFixed(2)}</span>
                </div>
              )}
              <div className="d-flex justify-content-between mb-3 fs-7 text-secondary">
                <span>Shipping</span>
                <span className="text-success fw-bold">Free</span>
              </div>
            </div>

            <div className="d-flex justify-content-between align-items-center border-top pt-3 mb-4 fw-bold fs-5">
              <span>{isCocoAmiora ? 'Total Payable' : 'Total'}</span>
              <span>₹{cocoTotal.toFixed(2)}</span>
            </div>

            {/* Payment Method Selector */}
            <div className="mb-4">
              <h4 className="fs-6 fw-bold mb-3">Select Payment Method</h4>
              {isCocoAmiora ? (
                <div className="d-flex flex-column gap-2 mb-3">
                  <div
                    className="p-3 rounded-3"
                    style={{
                      border: '1.5px solid #5f259f',
                      background: 'linear-gradient(180deg, #faf7ff 0%, #ffffff 100%)',
                    }}
                  >
                    <div className="d-flex align-items-center justify-content-between gap-2">
                      <div className="d-flex align-items-center gap-2.5">
                        <span
                          className="d-inline-flex align-items-center justify-content-center rounded-circle text-white fw-bold flex-shrink-0"
                          style={{ width: 34, height: 34, backgroundColor: '#5f259f', fontSize: '15px' }}
                        >
                          पे
                        </span>
                        <div>
                          <div className="fw-bold text-dark" style={{ fontSize: '0.92rem' }}>PhonePe Secure Checkout</div>
                          <div className="text-secondary" style={{ fontSize: '0.75rem' }}>UPI, Cards, NetBanking &amp; Wallets</div>
                        </div>
                      </div>
                      <span
                        className="px-2.5 py-1 rounded-pill fw-semibold"
                        style={{ backgroundColor: '#ede9fe', color: '#5f259f', fontSize: '0.7rem', border: '1px solid #ddd6fe' }}
                      >
                        Selected
                      </span>
                    </div>
                  </div>
                  {phonePeError && <div className="alert alert-danger py-2 px-3 fs-8 mt-2 mb-0">{phonePeError}</div>}
                </div>
              ) : (
                <>
                  <div className="d-flex gap-2 mb-3 flex-wrap">
                    <label className={`d-flex align-items-center gap-2 cursor-pointer p-2 border rounded flex-grow-1 ${paymentMethod === 'upi' ? 'border-primary bg-light' : ''}`}>
                      <input type="radio" name="paymentMethod" value="upi" checked={paymentMethod === 'upi'} onChange={() => setPaymentMethod('upi')} />
                      <span className="fw-semibold fs-7">UPI</span>
                    </label>
                    <label className={`d-flex align-items-center gap-2 cursor-pointer p-2 border rounded flex-grow-1 ${paymentMethod === 'card' ? 'border-primary bg-light' : ''}`}>
                      <input type="radio" name="paymentMethod" value="card" checked={paymentMethod === 'card'} onChange={() => setPaymentMethod('card')} />
                      <span className="fw-semibold fs-7">Credit / Debit Card</span>
                    </label>
                    <label className={`d-flex align-items-center gap-2 cursor-pointer p-2 border rounded flex-grow-1 ${paymentMethod === 'cod' ? 'border-success bg-light' : ''}`}>
                      <input type="radio" name="paymentMethod" value="cod" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} />
                      <span className="fw-semibold fs-7 text-success">Cash on Delivery</span>
                    </label>
                  </div>

                  {paymentMethod === 'upi' && (
                    <div className="p-3 bg-light rounded border">
                      <label className="form-label fs-7 fw-semibold">UPI ID</label>
                      <input type="text" className="form-control" placeholder="e.g. username@upi" />
                      <div className="form-text fs-8">A payment request will be sent to your UPI app.</div>
                    </div>
                  )}

                  {paymentMethod === 'card' && (
                    <div className="p-3 bg-light rounded border">
                      <label className="form-label fs-7 fw-semibold">Card Number</label>
                      <input type="text" className="form-control mb-2" placeholder="XXXX XXXX XXXX XXXX" maxLength="19" />
                      <div className="d-flex gap-2">
                        <div className="w-50">
                          <label className="form-label fs-7 fw-semibold">Expiry Date</label>
                          <input type="text" className="form-control" placeholder="MM/YY" maxLength="5" />
                        </div>
                        <div className="w-50">
                          <label className="form-label fs-7 fw-semibold">CVV</label>
                          <input type="password" className="form-control" placeholder="***" maxLength="4" />
                        </div>
                      </div>
                    </div>
                  )}

                  {paymentMethod === 'cod' && (
                    <div className="p-3 bg-light rounded border border-success-subtle">
                      <div className="fw-semibold fs-7 text-dark mb-1 d-flex align-items-center gap-1.5 text-success">
                        <span>&#10003;</span> Cash on Delivery Selected
                      </div>
                      <div className="text-secondary fs-8">
                        Pay with cash when your shipment arrives at your doorstep. No advance payment required.
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="d-flex flex-column gap-3 mt-4">
              <button
                type="button"
                onClick={handlePayment}
                className="btn w-100 py-3 fw-bold text-white fs-6 rounded-3 shadow-sm"
                style={{ backgroundColor: paymentMethod === 'cod' ? '#16a34a' : (isCocoAmiora && paymentMethod === 'phonepe' ? '#5f259f' : '#fb641b'), border: 'none' }}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Processing...' : (paymentMethod === 'cod' ? 'Confirm COD Order' : (isCocoAmiora && paymentMethod === 'phonepe' ? `Pay Now ₹${cocoTotal.toFixed(2)} with PhonePe` : 'Confirm Order'))}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
