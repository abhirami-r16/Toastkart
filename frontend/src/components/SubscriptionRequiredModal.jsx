import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, CheckCircle2, LogOut, Sparkles, ArrowRight } from 'lucide-react';
import { MONTHLY_PLANS, formatTrialRemaining } from '../utils/plans';

export default function SubscriptionRequiredModal({ onLogout, subscriptionSummary = null }) {
  const navigate = useNavigate();
  const [selectedPlan, setSelectedPlan] = useState('growth');

  // Never display if the user already has active paid or trial access
  if (subscriptionSummary?.has_access) {
    return null;
  }

  const status = String(subscriptionSummary?.status || '').toLowerCase();
  const isActiveTrial = Boolean(subscriptionSummary?.is_trial && !subscriptionSummary?.is_expired);
  const isCancelled = status === 'cancelled';
  const isExpired = Boolean(
    !isCancelled && (subscriptionSummary?.is_expired || status === 'expired')
  );
  const trialRemaining = isActiveTrial
    ? formatTrialRemaining(subscriptionSummary?.trial_ends_at)
    : null;

  const headingText = isActiveTrial
    ? 'Free Trial Active'
    : isExpired
    ? 'Trial Ended'
    : 'Subscription Required';

  const badgeText = isActiveTrial
    ? `Free Trial (${trialRemaining?.text || 'Active'})`
    : isExpired
    ? 'Trial Ended'
    : isCancelled
    ? 'Cancelled'
    : 'Plan Required';

  const bodyMessage = isActiveTrial
    ? `Your 3-day free trial is active with ${trialRemaining?.text || 'time'} remaining. Choose a subscription plan anytime to continue uninterrupted.`
    : isExpired
    ? 'Your 3-day free trial has ended. Choose a subscription plan to continue accessing your Toastkart dashboard.'
    : isCancelled
    ? 'Your subscription has been cancelled. Choose a subscription plan to continue accessing your Toastkart dashboard.'
    : 'Choose a subscription plan to activate your Toastkart store dashboard and business management features.';

  const handleChoosePlan = () => {
    navigate(`/plans?redirect=dashboard&plan=${selectedPlan}`);
  };

  const handleViewPlans = () => {
    navigate('/plans?redirect=dashboard');
  };

  return (
    <div
      className="position-fixed top-0 bottom-0 start-0 end-0 d-flex align-items-center justify-content-center p-3"
      style={{
        background: 'rgba(15, 23, 42, 0.82)',
        backdropFilter: 'blur(6px)',
        zIndex: 9999,
        overflowY: 'auto',
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="subscription-required-title"
    >
      <div
        className="w-100 bg-white rounded-4 shadow-lg overflow-hidden my-auto"
        style={{
          maxWidth: 680,
          border: '1px solid #e2e8f0',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Header */}
        <div
          className="px-4 py-3 text-white d-flex align-items-center justify-content-between"
          style={{
            background: 'linear-gradient(135deg, #ff5a1f 0%, #e64a19 100%)',
          }}
        >
          <div className="d-flex align-items-center gap-2">
            <div
              className="rounded-circle d-flex align-items-center justify-content-center"
              style={{
                width: 36,
                height: 36,
                background: 'rgba(255, 255, 255, 0.2)',
              }}
            >
              <Lock size={18} />
            </div>
            <div>
              <h3
                id="subscription-required-title"
                className="mb-0 fw-bold fs-5"
              >
                {headingText}
              </h3>
              <div style={{ fontSize: '0.78rem', opacity: 0.9 }}>
                Toastkart Store Owner Access
              </div>
            </div>
          </div>
          <span
            className="badge rounded-pill px-3 py-1.5"
            style={{
              background: 'rgba(255,255,255,0.2)',
              fontSize: '0.75rem',
              fontWeight: 600,
            }}
          >
            {badgeText}
          </span>
        </div>

        {/* Body */}
        <div className="p-4">
          <p className="text-secondary mb-4" style={{ fontSize: '0.95rem', lineHeight: 1.6 }}>
            {bodyMessage}
          </p>

          {/* Monthly Plan Options */}
          <div className="row g-3 mb-4">
            {MONTHLY_PLANS.map((plan) => {
              const isSelected = selectedPlan === plan.id;
              return (
                <div key={plan.id} className="col-12 col-md-4">
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedPlan(plan.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedPlan(plan.id);
                    }}
                    className="h-100 p-3 rounded-3 position-relative transition-all"
                    style={{
                      cursor: 'pointer',
                      border: isSelected ? '2px solid #ff5a1f' : '1px solid #e2e8f0',
                      background: isSelected ? 'rgba(255, 90, 31, 0.04)' : '#ffffff',
                      boxShadow: isSelected ? '0 8px 20px rgba(255, 90, 31, 0.12)' : 'none',
                    }}
                  >
                    {plan.popular && (
                      <span
                        className="badge position-absolute"
                        style={{
                          top: -10,
                          right: 12,
                          background: '#ff5a1f',
                          color: '#fff',
                          fontSize: '0.65rem',
                          fontWeight: 700,
                        }}
                      >
                        POPULAR
                      </span>
                    )}
                    <div className="d-flex align-items-center justify-content-between mb-1">
                      <span className="fw-bold text-dark fs-6">{plan.name}</span>
                      {isSelected && <CheckCircle2 size={18} style={{ color: '#ff5a1f' }} />}
                    </div>
                    <div className="fw-bolder fs-4 mb-1" style={{ color: '#ff5a1f' }}>
                      {plan.priceFormatted}
                      <span className="fs-8 fw-normal text-muted">/month</span>
                    </div>
                    <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                      {plan.tagline}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div
            className="p-2.5 px-3 rounded-3 mb-4 d-flex align-items-center gap-2"
            style={{ background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '0.82rem', color: '#475569' }}
          >
            <Sparkles size={16} style={{ color: '#ff5a1f', flexShrink: 0 }} />
            <span>
              All your store data, products, orders, and customer records are safely preserved and will unlock immediately after payment.
            </span>
          </div>

          {/* Action Buttons */}
          <div className="d-flex flex-column flex-sm-row align-items-stretch align-items-sm-center justify-content-between gap-2 pt-2 border-top">
            <button
              type="button"
              onClick={onLogout}
              className="btn btn-outline-danger d-flex align-items-center justify-content-center gap-2 px-3 py-2 fw-semibold"
              style={{ borderRadius: '8px', fontSize: '0.88rem' }}
            >
              <LogOut size={16} />
              Logout
            </button>

            <div className="d-flex flex-column flex-sm-row gap-2">
              <button
                type="button"
                onClick={handleViewPlans}
                className="btn btn-light border px-3 py-2 fw-semibold"
                style={{ borderRadius: '8px', fontSize: '0.88rem', color: '#1e293b' }}
              >
                View Subscription Plans
              </button>
              <button
                type="button"
                onClick={handleChoosePlan}
                className="btn px-4 py-2 border-0 fw-bold text-white d-flex align-items-center justify-content-center gap-2"
                style={{
                  background: 'linear-gradient(135deg, #ff5a1f 0%, #e64a19 100%)',
                  borderRadius: '8px',
                  fontSize: '0.9rem',
                  boxShadow: '0 4px 12px rgba(255, 90, 31, 0.3)',
                }}
              >
                Choose a Plan <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

