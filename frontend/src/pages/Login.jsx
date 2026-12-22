
import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useSEO from '../hooks/useSEO';
import ToastKartLogo from '../components/ToastKartLogo';
import { GoogleLogin } from '@react-oauth/google';
import { isNativeApp, nativeGoogleSignIn } from '../utils/nativeGoogleAuth';
import { Eye, EyeOff } from 'lucide-react';

const goslotLoginStyles = `
  .goslot-login-bg {
    background: #ffffff;
    min-height: 100vh;
    font-family: system-ui, -apple-system, sans-serif;
  }

  .goslot-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1.5rem 2rem;
  }

  .goslot-nav-links {
    display: none;
  }

  @media (min-width: 768px) {
    .goslot-nav-links {
      display: flex;
      gap: 2rem;
      font-weight: 500;
      color: #1a1a1a;
    }
  }

  .goslot-login-card {
    background: #ffffff;
    border-radius: 24px;
    padding: 3rem;
    width: 100%;
    max-width: 480px;
    box-shadow: 0 20px 40px -15px rgba(0,0,0,0.08);
    border: 1px solid #f0f0f0;
    margin: 2rem auto;
  }

  .goslot-label {
    display: block;
    font-size: 0.75rem;
    font-weight: 700;
    color: #1a1a1a;
    margin-bottom: 0.5rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }

  .goslot-input {
    width: 100%;
    padding: 0.875rem 1rem;
    border: 1px solid #e0e0e0;
    border-radius: 8px;
    font-size: 1rem;
    color: #1a1a1a;
    transition: all 0.2s;
    background: #ffffff;
  }

  .goslot-input:focus {
    outline: none;
    border-color: #FF5722;
    background: #ffffff;
    box-shadow: 0 0 0 3px rgba(255, 87, 34, 0.15);
  }

  .goslot-input::placeholder {
    color: #999;
  }

  .goslot-btn-green {
    width: 100%;
    background: linear-gradient(135deg, #FF5722 0%, #FF8A65 100%);
    color: white;
    font-weight: 600;
    padding: 0.875rem;
    border-radius: 9999px;
    border: none;
    cursor: pointer;
    transition: all 0.2s;
    font-size: 1rem;
    box-shadow: 0 4px 15px rgba(255, 87, 34, 0.3);
  }

  .goslot-btn-green:hover {
    background: linear-gradient(135deg, #E64A19 0%, #FF5722 100%);
    transform: translateY(-1px);
    box-shadow: 0 6px 20px rgba(255, 87, 34, 0.4);
  }

  .goslot-btn-google {
    width: 100%;
    background: #ffffff;
    color: #1a1a1a;
    font-weight: 600;
    padding: 0.875rem;
    border-radius: 9999px;
    border: 1px solid #e0e0e0;
    cursor: pointer;
    transition: all 0.2s;
    font-size: 1rem;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.65rem;
  }

  .goslot-btn-google:hover {
    background: #f9f9f9;
    border-color: #ccc;
  }

  .goslot-btn-google:disabled {
    opacity: 0.65;
    cursor: not-allowed;
  }

  .goslot-google-icon {
    width: 20px;
    height: 20px;
    flex-shrink: 0;
    display: block;
  }

  .goslot-divider {
    display: flex;
    align-items: center;
    text-align: center;
    color: #999;
    font-size: 0.75rem;
    font-weight: 600;
    margin: 1.5rem 0;
  }

  .goslot-divider::before,
  .goslot-divider::after {
    content: '';
    flex: 1;
    border-bottom: 1px solid #e0e0e0;
  }

  .goslot-divider::before {
    margin-right: 1em;
  }

  .goslot-divider::after {
    margin-left: 1em;
  }

  .goslot-login-bg h1,
  .goslot-login-bg h2,
  .goslot-login-bg h3,
  .goslot-login-bg h4 {
    color: #1a1a1a !important;
  }

  .goslot-login-bg p,
  .goslot-login-bg span,
  .goslot-login-bg div,
  .goslot-login-bg label,
  .goslot-login-bg a {
    color: #1a1a1a !important;
  }

  .goslot-login-bg .text-muted,
  .goslot-login-bg p.text-muted {
    color: #777777 !important;
  }

  .goslot-login-bg .text-dark {
    color: #1a1a1a !important;
  }

  .goslot-login-bg .border-top {
    border-color: #e0e0e0 !important;
  }

  @media (max-width: 575px) {
    .goslot-login-card {
      padding: 2rem 1.5rem;
      margin: 1rem auto;
      border-radius: 16px;
    }

    .goslot-nav {
      padding: 1rem;
    }

    .goslot-login-bg h1 {
      font-size: 1.5rem !important;
    }

    .goslot-input {
      padding: 0.75rem 1rem;
    }

    .goslot-btn-green,
    .goslot-btn-google {
      padding: 0.75rem;
    }
  }
`;

export default function Login() {
  const { login, updatePassword, googleLogin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [googleCredential, setGoogleCredential] = useState(null);
  const [googleAccountInfo, setGoogleAccountInfo] = useState(null);
  const [resetSent, setResetSent] = useState(false);

  useSEO({
    title: 'Login into Toastkart',
    description: 'Access your centralized merchant dashboard',
  });

  // INTERNET CONNECTION CHECK

  const getOfflineMessage = () => {
    return 'No Internet Connection. Please check your internet connection and try again.';
  };

  const checkInternetConnection = async () => {
    const controller = new AbortController();
    let timeoutId;

    try {
      timeoutId = setTimeout(() => controller.abort(), 5000);

      await fetch('https://www.google.com/generate_204', {
        method: 'GET',
        mode: 'no-cors',
        cache: 'no-store',
        credentials: 'omit',
        signal: controller.signal,
      });

      return true;
    } catch (err) {
      setError(getOfflineMessage());
      return false;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  };

  // JWT DECODER

  const decodeJwt = (token) => {
    try {
      return JSON.parse(atob(token.split('.')[1]));
    } catch (e) {
      return null;
    }
  };

  // GOOGLE LOGIN SUCCESS

  const handleGoogleSuccess = async (credentialResponse) => {
    const internetAvailable = await checkInternetConnection();

    if (!internetAvailable) return;

    if (!credentialResponse?.credential) {
      setError('Google authentication token was not received.');
      return;
    }

    const decoded = decodeJwt(credentialResponse.credential);

    if (decoded) {
      setGoogleAccountInfo(decoded);
      setGoogleCredential(credentialResponse.credential);
      setError('');
    } else {
      setError('Invalid Google token');
    }
  };

  // CONFIRM GOOGLE LOGIN

  const confirmGoogleLogin = async () => {
    if (!googleCredential) return;

    setLoading(true);
    setError('');

    try {
      const internetAvailable = await checkInternetConnection();

      if (!internetAvailable) return;

      const res = await googleLogin(googleCredential);

      if (res.success) {
        const loggedUser = res.user;

        const isAdmin =
          loggedUser?.role === 'admin' ||
          loggedUser?.email === 'admin@gmail.com';

        if (isAdmin) {
          navigate('/admin/dashboard', { replace: true });
        } else {
          navigate('/owner/dashboard', { replace: true });
        }
      } else {
        setError(res.message || 'Google login failed. Please try again.');
      }
    } catch (err) {
      console.error('Google login failed:', err);

      const internetAvailable = await checkInternetConnection();

      if (!internetAvailable) {
        setError(getOfflineMessage());
      } else {
        setError('Google authentication failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  // WEB GOOGLE LOGIN ERROR

  const handleGoogleError = async () => {
    const internetAvailable = await checkInternetConnection();

    if (!internetAvailable) {
      setError(getOfflineMessage());
    } else {
      setError('Google Login Failed. Please try again.');
    }

    setLoading(false);
  };

  // NATIVE ANDROID GOOGLE LOGIN

  const handleNativeGoogleLogin = async () => {
    setLoading(true);
    setError('');

    try {
      const internetAvailable = await checkInternetConnection();

      if (!internetAvailable) return;

      const { idToken } = await nativeGoogleSignIn();

      const internetAvailableAfterLogin =
        await checkInternetConnection();

      if (!internetAvailableAfterLogin) return;

      if (!idToken) {
        setError('Google authentication token was not received.');
        return;
      }

      await handleGoogleSuccess({
        credential: idToken,
      });
    } catch (err) {
      if (err?.code === 'USER_CANCELLED') return;

      console.error('Native Google login failed:', err);

      const internetAvailable = await checkInternetConnection();

      if (!internetAvailable) {
        setError(getOfflineMessage());
      } else {
        setError(
          'Google Sign-In failed. Please try again or use email login.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // UPDATE PASSWORD

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setError('');

    const internetAvailable = await checkInternetConnection();

    if (!internetAvailable) return;

    const emailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/;

    if (!emailRegex.test(email)) {
      setError('Please enter a valid Gmail address ending with @gmail.com');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      const res = await updatePassword(email, newPassword);

      if (res.success) {
        setResetSent(true);
      } else {
        setError(res.message || 'Password update failed. Please try again.');
      }
    } catch (err) {
      console.error('Password update failed:', err);

      const internetAvailable = await checkInternetConnection();

      if (!internetAvailable) {
        setError(getOfflineMessage());
      } else {
        setError('Password update failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  // EMAIL LOGIN

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const internetAvailable = await checkInternetConnection();

    if (!internetAvailable) return;

    const emailRegex = /^[a-zA-Z0-9._%+-]+@gmail\.com$/;

    if (!emailRegex.test(email)) {
      setError('Please enter a valid Gmail address ending with @gmail.com');
      return;
    }

    setLoading(true);

    try {
      const res = await login(email, password);

      if (res.success) {
        const loggedUser = res.user;

        const isAdmin =
          loggedUser?.role === 'admin' ||
          loggedUser?.email === 'admin@gmail.com' ||
          email.toLowerCase().trim() === 'admin@gmail.com';

        if (isAdmin) {
          navigate('/admin/dashboard', { replace: true });
        } else {
          navigate('/owner/dashboard', { replace: true });
        }
      } else {
        setError(
          res.message ||
          'Authentication failed. Please verify your credentials.'
        );
      }
    } catch (err) {
      console.error('Email login failed:', err);

      const internetAvailable = await checkInternetConnection();

      if (!internetAvailable) {
        setError(getOfflineMessage());
      } else {
        setError('Authentication failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  // GOOGLE LOGO

  const GoogleIcon = () => (
    <svg
      className="goslot-google-icon"
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.9 6.1-15z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z"
      />
      <path
        fill="#FBBC05"
        d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18z"
      />
      <path
        fill="#EA4335"
        d="M24 11.9c3 0 5.7 1 7.8 3.1l5.9-5.9C34.1 5.8 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4z"
      />
    </svg>
  );

  // RENDER

  return (
    <div className="goslot-login-bg">

      <style dangerouslySetInnerHTML={{ __html: goslotLoginStyles }} />

      <nav className="goslot-nav container-xl mx-auto">

        <div
          className="d-flex align-items-center gap-2 cursor-pointer"
          onClick={() => navigate('/')}
        >
          <ToastKartLogo width={160} />
        </div>

        <div className="goslot-nav-links">
          <a href="/" className="text-decoration-none text-dark">Home</a>
          <a href="/#features" className="text-decoration-none text-dark">Features</a>
          <a href="/portfolio" className="text-decoration-none text-dark">Portfolio</a>
          <a href="/#about" className="text-decoration-none text-dark">About</a>
        </div>

        <button
          onClick={() => navigate('/register')}
          className="d-none d-sm-block goslot-btn-green"
          style={{ width: 'auto', padding: '0.5rem 1.5rem' }}
        >
          Get Started
        </button>

      </nav>

      <div className="d-flex align-items-center justify-content-center px-3">

        <div className="goslot-login-card">

          <div className="text-center mb-4 pb-2">
            <h1
              className="fw-bold text-dark mb-2 fs-3"
              style={{ letterSpacing: '-0.5px' }}
            >
              {isForgotPassword ? 'Reset Password' : 'Login into Toastkart'}
            </h1>

            <p className="text-muted fs-6 mb-0">
              {isForgotPassword
                ? 'Enter your email and a new password'
                : 'Access your centralized merchant dashboard'}
            </p>
          </div>

          {error && (
            <div className="alert alert-danger py-2 px-3 fs-7 mb-4 rounded-3 text-center">
              {error}
            </div>
          )}

          {googleAccountInfo ? (

            <div className="text-center pt-2 pb-4">

              <h5 className="mb-3 fw-bold">Continue with Google</h5>

              <div className="mb-4">

                <img
                  src={googleAccountInfo.picture}
                  alt="Profile"
                  className="rounded-circle mb-2"
                  style={{ width: '60px', height: '60px' }}
                  onError={(e) => {
                    e.target.style.display = 'none';
                  }}
                />

                <p className="mb-0 fw-semibold">
                  {googleAccountInfo.name}
                </p>

                <p className="text-muted fs-7 mb-0">
                  {googleAccountInfo.email}
                </p>

              </div>

              <p className="fs-7 text-muted mb-4">
                This Google account will be used to sign in to Toastkart.
              </p>

              <button
                type="button"
                className="goslot-btn-green w-100 mb-3"
                onClick={confirmGoogleLogin}
                disabled={loading}
              >
                {loading ? 'Continuing...' : 'Continue'}
              </button>

              <button
                type="button"
                className="btn btn-link text-decoration-none text-muted p-0 fs-7"
                onClick={() => {
                  setGoogleAccountInfo(null);
                  setGoogleCredential(null);
                }}
                disabled={loading}
              >
                Cancel
              </button>

            </div>

          ) : isForgotPassword ? (

            resetSent ? (

              <div className="text-center pt-2">

                <div className="alert alert-success py-3 px-3 fs-6 mb-4 rounded-3 text-start">
                  Your password for <strong>{email}</strong> has been updated successfully.
                </div>

                <button
                  type="button"
                  className="goslot-btn-google mb-3"
                  onClick={() => {
                    setIsForgotPassword(false);
                    setResetSent(false);
                    setEmail('');
                    setNewPassword('');
                    setConfirmPassword('');
                    setError('');
                  }}
                >
                  Back to login
                </button>

              </div>

            ) : (

              <form onSubmit={handleUpdatePassword}>

                <div className="mb-3">
                  <label className="goslot-label">EMAIL ADDRESS</label>
                  <input
                    type="email"
                    className="goslot-input"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="mb-3">
                  <label className="goslot-label">NEW PASSWORD</label>

                  <div className="position-relative">
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      className="goslot-input"
                      style={{ paddingRight: '2.75rem' }}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />

                    <button
                      type="button"
                      className="position-absolute border-0 bg-transparent d-flex align-items-center justify-content-center"
                      style={{
                        right: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: '#6b7280',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      tabIndex={-1}
                      aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    >
                      {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <div className="mb-4">
                  <label className="goslot-label">RE-ENTER PASSWORD</label>

                  <div className="position-relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      className="goslot-input"
                      style={{ paddingRight: '2.75rem' }}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />

                    <button
                      type="button"
                      className="position-absolute border-0 bg-transparent d-flex align-items-center justify-content-center"
                      style={{
                        right: '12px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        color: '#6b7280',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      tabIndex={-1}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    >
                      {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="goslot-btn-green mb-3"
                  disabled={loading}
                >
                  {loading ? 'Updating...' : 'Update Password'}
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    className="btn btn-link text-decoration-none text-muted p-0"
                    onClick={() => {
                      setIsForgotPassword(false);
                      setError('');
                    }}
                  >
                    Cancel
                  </button>
                </div>

              </form>

            )

          ) : (

            <form onSubmit={handleSubmit}>

              <div className="mb-3">
                <label className="goslot-label">EMAIL ADDRESS</label>
                <input
                  type="email"
                  className="goslot-input"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="mb-4">
                <label className="goslot-label">PASSWORD</label>

                <div className="position-relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="goslot-input"
                    style={{ paddingRight: '2.75rem' }}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />

                  <button
                    type="button"
                    className="position-absolute border-0 bg-transparent d-flex align-items-center justify-content-center"
                    style={{
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: '#6b7280',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="d-flex align-items-center justify-content-between mb-4">

                <label className="d-flex align-items-center gap-2 cursor-pointer text-muted fs-7">
                  <input
                    type="checkbox"
                    className="form-check-input mt-0"
                    style={{
                      cursor: 'pointer',
                      accentColor: '#FF5722',
                    }}
                  />
                  <span>Keep me logged in</span>
                </label>

                <a
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    setIsForgotPassword(true);
                    setError('');
                  }}
                  className="text-decoration-none fs-7 fw-semibold"
                  style={{ color: '#FF5722' }}
                >
                  Forgot password?
                </a>

              </div>

              <button
                type="submit"
                className="goslot-btn-green mb-2"
                disabled={loading}
              >
                {loading ? 'Logging in...' : 'Log in to dashboard'}
              </button>

              <div className="goslot-divider">OR</div>

              {/* GOOGLE LOGIN WITH LOGO */}

              <div className="d-flex justify-content-center">

                {isNativeApp() ? (

                  <button
                    type="button"
                    className="goslot-btn-google"
                    onClick={handleNativeGoogleLogin}
                    disabled={loading}
                  >
                    {!loading && <GoogleIcon />}

                    {loading
                      ? 'Connecting to Google...'
                      : 'Continue with Google'}
                  </button>

                ) : (

                  <GoogleLogin
                    onSuccess={handleGoogleSuccess}
                    onError={handleGoogleError}
                    useOneTap={false}
                    text="continue_with"
                    shape="pill"
                    theme="outline"
                    size="large"
                  />

                )}

              </div>

              <div className="text-center mt-4 pt-3 border-top">
                <span className="text-muted fs-7">
                  Don't have an account?{' '}
                </span>

                <NavLink
                  to="/register"
                  className="text-decoration-none fw-bold"
                  style={{ color: '#FF5722' }}
                >
                  Register here
                </NavLink>
              </div>

            </form>

          )}

        </div>

      </div>

    </div>
  );
}
