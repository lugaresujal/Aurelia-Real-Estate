import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  User,
  UserPlus,
  LogIn,
  Mail,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  X,
  CheckCircle2,
} from 'lucide-react';
import InnerPageBanner from '@/components/layout/InnerPageBanner';
import { PhoneInput } from '@/components/PhoneInput';
import { A } from '@/lib/assets';
import { useLocationContext } from '@/contexts/LocationContext';
import { validateEmail, validateName, validatePhone } from '@/lib/validation';
import '@/styles/auth.css';

// Pune local hero video (same one used in HeroSection)
import puneAuthVideo from '@/assets/images/pune-herosection-updated.mp4';

// Dubai hero video (same one used in HeroSection)
const DUBAI_AUTH_VIDEO = 'https://binghattiweb.imgix.net/hero-desktop-new-1.mp4';

type AuthTab = 'login' | 'register';

/* ------------------------- Google button helpers ------------------------- */
const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path
      fill="#EA4335"
      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
    />
    <path
      fill="#FBBC05"
      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
    />
    <path
      fill="#34A853"
      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
    />
  </svg>
);

const AuthDivider = ({ label }: { label: string }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      margin: '18px 0',
      color: 'var(--mut)',
      fontSize: '12px',
      letterSpacing: '0.08em',
      textTransform: 'uppercase',
    }}
  >
    <span style={{ flex: 1, height: '1px', background: 'rgba(0,0,0,0.12)' }} />
    <span>{label}</span>
    <span style={{ flex: 1, height: '1px', background: 'rgba(0,0,0,0.12)' }} />
  </div>
);

const GoogleButton = ({ onClick }: { onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    style={{
      width: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '10px',
      padding: '13px 16px',
      background: '#fff',
      color: '#3c4043',
      border: '1px solid #dadce0',
      borderRadius: '8px',
      fontSize: '14px',
      fontWeight: 600,
      cursor: 'pointer',
    }}
  >
    <GoogleIcon />
    Continue with Google
  </button>
);

export default function Auth() {
  const { pathname } = useLocation();
  const { isDubai } = useLocationContext();

  const [tab, setTab] = useState<AuthTab>(() =>
    pathname === '/register' || pathname === '/create-account' ? 'register' : 'login',
  );

  // Background video changes with the Pune / Dubai tab
  const bgVideo = isDubai ? DUBAI_AUTH_VIDEO : puneAuthVideo;

  /* ----------------------------- Login state ----------------------------- */
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState<{
    email?: string;
    password?: string;
    general?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Forgot password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const [forgotError, setForgotError] = useState('');

  const validateLogin = () => {
    const errs: { email?: string; password?: string } = {};

    const emailErr = validateEmail(email);
    if (emailErr) errs.email = emailErr;

    if (!password) {
      errs.password = 'Please enter your password.';
    } else if (password.length < 6) {
      errs.password = 'Password must be at least 6 characters.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateLogin()) return;

    setIsSubmitting(true);
    // Frontend UI submission handling
    setTimeout(() => {
      setIsSubmitting(false);
      setSubmitted(true);
    }, 600);
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const emailErr = validateEmail(forgotEmail);
    if (emailErr) {
      setForgotError(emailErr);
      return;
    }
    setForgotError('');
    setForgotSent(true);
  };

  /* Google sign-in / sign-up (used by both Login and Create Account) */
  const handleGoogleAuth = () => {
    // TODO: connect your Google OAuth flow here
    // (e.g. redirect to your backend's /auth/google URL or use Google Identity Services).
    console.log('Continue with Google clicked');
  };

  /* --------------------------- Register state ---------------------------- */
  const [name, setName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [countryCode, setCountryCode] = useState(isDubai ? '+971' : '+91');
  const [countryIso, setCountryIso] = useState(isDubai ? 'AE' : 'IN');
  const [phone, setPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [terms, setTerms] = useState(false);

  const [regErrors, setRegErrors] = useState<{
    name?: string;
    email?: string;
    phone?: string;
    password?: string;
    confirmPassword?: string;
    terms?: string;
  }>({});
  const [isRegSubmitting, setIsRegSubmitting] = useState(false);
  const [regSubmitted, setRegSubmitted] = useState(false);

  const validateRegister = () => {
    const errs: typeof regErrors = {};

    const nameErr = validateName(name, { label: 'full name' });
    if (nameErr) errs.name = nameErr;

    const emailErr = validateEmail(regEmail);
    if (emailErr) errs.email = emailErr;

    const phoneErr = validatePhone(phone, { countryCode, countryIso });
    if (phoneErr) errs.phone = phoneErr;

    if (!regPassword) {
      errs.password = 'Please create a password.';
    } else if (regPassword.length < 8) {
      errs.password = 'Password must be at least 8 characters.';
    } else if (!/[A-Za-z]/.test(regPassword) || !/[0-9]/.test(regPassword)) {
      errs.password = 'Password must include both letters and numbers.';
    }

    if (!confirmPassword) {
      errs.confirmPassword = 'Please confirm your password.';
    } else if (confirmPassword !== regPassword) {
      errs.confirmPassword = 'Passwords do not match.';
    }

    if (!terms) {
      errs.terms = 'You must agree to the Terms & Conditions and Privacy Policy.';
    }

    setRegErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleRegSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateRegister()) return;

    setIsRegSubmitting(true);
    setTimeout(() => {
      setIsRegSubmitting(false);
      setRegSubmitted(true);
    }, 700);
  };

  return (
    <>
      <InnerPageBanner
        eyebrow="Aurelia Membership"
        title={tab === 'login' ? 'Member Sign In' : 'Create Your Account'}
        sub={
          tab === 'login'
            ? 'Access your portfolio briefings, saved properties, and private advisory requests.'
            : 'Join Aurelia for exclusive off-plan access, direct developer allocations, and tailored cross-border advisory.'
        }
        img={
          !isDubai
            ? tab === 'login'
              ? 'lodha-massimo-1.jpg'
              : 'ceratec-tower-108-1.jpg'
            : tab === 'login'
              ? 'binghatti-aquarise-16.webp'
              : '31-above-by-beyond-4.jpeg'
        }
        pos="center 50%"
        crumbs={[['Home', '/'], [tab === 'login' ? 'Sign In' : 'Create Account']]}
      />

      <section
        className="auth-page"
        style={{ position: 'relative', overflow: 'hidden' }}
      >
        {/* Background video (Pune video on Pune tab, Dubai video on Dubai tab) */}
        <video
          key={isDubai ? 'dubai-auth-bg' : 'pune-auth-bg'}
          src={bgVideo}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            zIndex: 0,
            pointerEvents: 'none',
          }}
        />
        {/* Dark overlay so the card stays readable over the video */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.4) 45%, rgba(0,0,0,0.65) 100%)',
            zIndex: 1,
            pointerEvents: 'none',
          }}
        />

        <div className="auth-card-wrap" style={{ position: 'relative', zIndex: 2 }}>
          <div className="auth-card">
            <div className="auth-header">
              <Link to="/" style={{ display: 'inline-block', marginBottom: '14px' }}>
                <img
                  src={A('logo-new.png')}
                  alt="Aurelia Real Estate Company"
                  style={{
                    height: '44px',
                    width: 'auto',
                    maxWidth: '200px',
                    objectFit: 'contain',
                  }}
                />
              </Link>
              {tab === 'login' ? (
                <>
                  <small>Client Portal</small>
                  <h1>Welcome Back</h1>
                  <p>Sign in to manage your real estate inquiries and saved developments.</p>
                </>
              ) : (
                <>
                  <small>Client Registration</small>
                  <h1>Join Aurelia</h1>
                  <p>
                    Experience institutional real estate advisory tailored for Pune and Dubai.
                  </p>
                </>
              )}
            </div>

            {/* Login / Create Account toggle */}
            <div className="auth-tabs" role="tablist" aria-label="Authentication">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'login'}
                className={`auth-tab${tab === 'login' ? ' active' : ''}`}
                onClick={() => setTab('login')}
              >
                <LogIn size={15} /> Login
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'register'}
                className={`auth-tab${tab === 'register' ? ' active' : ''}`}
                onClick={() => setTab('register')}
              >
                <UserPlus size={15} /> Create Account
              </button>
            </div>

            {tab === 'login' ? (
              submitted ? (
                <div style={{ textAlign: 'center', padding: '20px 0' }}>
                  <CheckCircle2
                    size={48}
                    style={{ color: 'var(--gold)', margin: '0 auto 16px' }}
                  />
                  <h3 style={{ fontSize: '20px', color: 'var(--bur)', marginBottom: '8px' }}>
                    Verification in Progress
                  </h3>
                  <p
                    style={{
                      fontSize: '14px',
                      color: 'var(--mut)',
                      lineHeight: 1.6,
                      marginBottom: '24px',
                    }}
                  >
                    Signed in as <b>{email}</b>. Live session authorization is active for
                    this device.
                  </p>
                  <Link to="/exclusive-projects" className="btn gold" style={{ width: '100%' }}>
                    Explore Portfolio
                  </Link>
                </div>
              ) : (
                <>
                  {/* Continue with Google */}
                  <div style={{ marginTop: '4px' }}>
                    <GoogleButton onClick={handleGoogleAuth} />
                    <AuthDivider label="or continue with email" />
                  </div>

                  <form className="auth-form" onSubmit={handleSubmit} noValidate>
                    {/* Email Field */}
                    <div className="auth-field">
                      <label htmlFor="login-email">Email Address</label>
                      <div className="auth-input-wrap">
                        <Mail size={18} className="auth-input-icon" />
                        <input
                          id="login-email"
                          type="email"
                          className={`auth-input ${errors.email ? 'error' : ''}`}
                          placeholder="name@example.com"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (errors.email) setErrors({ ...errors, email: undefined });
                          }}
                          autoComplete="email"
                        />
                      </div>
                      {errors.email && (
                        <div className="auth-error-msg">
                          <AlertCircle size={14} /> {errors.email}
                        </div>
                      )}
                    </div>

                    {/* Password Field */}
                    <div className="auth-field">
                      <label htmlFor="login-password">Password</label>
                      <div className="auth-input-wrap">
                        <Lock size={18} className="auth-input-icon" />
                        <input
                          id="login-password"
                          type={showPw ? 'text' : 'password'}
                          className={`auth-input ${errors.password ? 'error' : ''}`}
                          placeholder="Enter your password"
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            if (errors.password) setErrors({ ...errors, password: undefined });
                          }}
                          autoComplete="current-password"
                        />
                        <button
                          type="button"
                          className="auth-pw-toggle"
                          onClick={() => setShowPw(!showPw)}
                          aria-label={showPw ? 'Hide password' : 'Show password'}
                        >
                          {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                      {errors.password && (
                        <div className="auth-error-msg">
                          <AlertCircle size={14} /> {errors.password}
                        </div>
                      )}
                    </div>

                    {/* Remember Me & Forgot Password */}
                    <div className="auth-row-between">
                      <label className="auth-checkbox">
                        <input
                          type="checkbox"
                          checked={remember}
                          onChange={(e) => setRemember(e.target.checked)}
                        />
                        <span>Remember me</span>
                      </label>

                      <button
                        type="button"
                        className="auth-link"
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          padding: 0,
                        }}
                        onClick={() => {
                          setForgotOpen(true);
                          setForgotSent(false);
                          setForgotError('');
                          setForgotEmail(email);
                        }}
                      >
                        Forgot Password?
                      </button>
                    </div>

                    {/* Submit Button */}
                    <button
                      type="submit"
                      className="btn gold auth-submit-btn"
                      disabled={isSubmitting}
                    >
                      {isSubmitting ? 'Authenticating...' : 'Sign In'}
                    </button>
                  </form>
                </>
              )
            ) : regSubmitted ? (
              <div style={{ textAlign: 'center', padding: '20px 0' }}>
                <CheckCircle2 size={48} style={{ color: 'var(--gold)', margin: '0 auto 16px' }} />
                <h3 style={{ fontSize: '20px', color: 'var(--bur)', marginBottom: '8px' }}>
                  Account Created Successfully
                </h3>
                <p style={{ fontSize: '14px', color: 'var(--mut)', lineHeight: 1.6, marginBottom: '24px' }}>
                  Welcome to Aurelia, <b>{name}</b>. A verification confirmation has been sent to{' '}
                  <b>{regEmail}</b>.
                </p>
                <div style={{ display: 'flex', gap: '12px', flexDirection: 'column' }}>
                  <button
                    type="button"
                    className="btn gold"
                    style={{ width: '100%' }}
                    onClick={() => setTab('login')}
                  >
                    Proceed to Sign In
                  </button>
                  <Link to="/exclusive-projects" className="btn-o" style={{ width: '100%' }}>
                    Browse Verified Developments
                  </Link>
                </div>
              </div>
            ) : (
              <>
                {/* Continue with Google */}
                <div style={{ marginTop: '4px' }}>
                  <GoogleButton onClick={handleGoogleAuth} />
                  <AuthDivider label="or sign up with email" />
                </div>

                <form className="auth-form" onSubmit={handleRegSubmit} noValidate>
                  {/* Full Name */}
                  <div className="auth-field">
                    <label htmlFor="reg-name">Full Name</label>
                    <div className="auth-input-wrap">
                      <User size={18} className="auth-input-icon" />
                      <input
                        id="reg-name"
                        type="text"
                        className={`auth-input ${regErrors.name ? 'error' : ''}`}
                        placeholder="e.g. Vikram Malhotra"
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          if (regErrors.name) setRegErrors({ ...regErrors, name: undefined });
                        }}
                        autoComplete="name"
                      />
                    </div>
                    {regErrors.name && (
                      <div className="auth-error-msg">
                        <AlertCircle size={14} /> {regErrors.name}
                      </div>
                    )}
                  </div>

                  {/* Email Address */}
                  <div className="auth-field">
                    <label htmlFor="reg-email">Email Address</label>
                    <div className="auth-input-wrap">
                      <Mail size={18} className="auth-input-icon" />
                      <input
                        id="reg-email"
                        type="email"
                        className={`auth-input ${regErrors.email ? 'error' : ''}`}
                        placeholder="name@example.com"
                        value={regEmail}
                        onChange={(e) => {
                          setRegEmail(e.target.value);
                          if (regErrors.email) setRegErrors({ ...regErrors, email: undefined });
                        }}
                        autoComplete="email"
                      />
                    </div>
                    {regErrors.email && (
                      <div className="auth-error-msg">
                        <AlertCircle size={14} /> {regErrors.email}
                      </div>
                    )}
                  </div>

                  {/* Mobile Number with Country Code */}
                  <div className="auth-field">
                    <label htmlFor="reg-phone">Mobile Number</label>
                    <PhoneInput
                      id="reg-phone"
                      market={isDubai ? 'Dubai' : 'Pune'}
                      countryCode={countryIso}
                      value={phone}
                      invalid={Boolean(regErrors.phone)}
                      autoComplete="tel"
                      onValueChange={({ national, dialCode, iso }) => {
                        setPhone(national);
                        setCountryCode(dialCode);
                        setCountryIso(iso);
                        if (regErrors.phone) setRegErrors({ ...regErrors, phone: undefined });
                      }}
                    />
                    {regErrors.phone && (
                      <div className="auth-error-msg">
                        <AlertCircle size={14} /> {regErrors.phone}
                      </div>
                    )}
                  </div>

                  {/* Password */}
                  <div className="auth-field">
                    <label htmlFor="reg-password">Password</label>
                    <div className="auth-input-wrap">
                      <Lock size={18} className="auth-input-icon" />
                      <input
                        id="reg-password"
                        type={showRegPw ? 'text' : 'password'}
                        className={`auth-input ${regErrors.password ? 'error' : ''}`}
                        placeholder="At least 8 characters (letters & numbers)"
                        value={regPassword}
                        onChange={(e) => {
                          setRegPassword(e.target.value);
                          if (regErrors.password) setRegErrors({ ...regErrors, password: undefined });
                        }}
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        className="auth-pw-toggle"
                        onClick={() => setShowRegPw(!showRegPw)}
                        aria-label={showRegPw ? 'Hide password' : 'Show password'}
                      >
                        {showRegPw ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    {regErrors.password && (
                      <div className="auth-error-msg">
                        <AlertCircle size={14} /> {regErrors.password}
                      </div>
                    )}
                  </div>

                  {/* Confirm Password */}
                  <div className="auth-field">
                    <label htmlFor="reg-confirm-password">Confirm Password</label>
                    <div className="auth-input-wrap">
                      <Lock size={18} className="auth-input-icon" />
                      <input
                        id="reg-confirm-password"
                        type={showConfirmPw ? 'text' : 'password'}
                        className={`auth-input ${regErrors.confirmPassword ? 'error' : ''}`}
                        placeholder="Re-enter your password"
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (regErrors.confirmPassword)
                            setRegErrors({ ...regErrors, confirmPassword: undefined });
                        }}
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        className="auth-pw-toggle"
                        onClick={() => setShowConfirmPw(!showConfirmPw)}
                        aria-label={showConfirmPw ? 'Hide password' : 'Show password'}
                      >
                        {showConfirmPw ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                    {regErrors.confirmPassword && (
                      <div className="auth-error-msg">
                        <AlertCircle size={14} /> {regErrors.confirmPassword}
                      </div>
                    )}
                  </div>

                  {/* Terms and Conditions Checkbox */}
                  <div className="auth-field">
                    <label className="auth-checkbox">
                      <input
                        type="checkbox"
                        checked={terms}
                        onChange={(e) => {
                          setTerms(e.target.checked);
                          if (regErrors.terms) setRegErrors({ ...regErrors, terms: undefined });
                        }}
                      />
                      <span>
                        I agree to the{' '}
                        <Link to="/privacy-policy" target="_blank" className="auth-link">
                          Terms of Service
                        </Link>{' '}
                        and{' '}
                        <Link to="/privacy-policy" target="_blank" className="auth-link">
                          Privacy Policy
                        </Link>
                      </span>
                    </label>
                    {regErrors.terms && (
                      <div className="auth-error-msg">
                        <AlertCircle size={14} /> {regErrors.terms}
                      </div>
                    )}
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    className="btn gold auth-submit-btn"
                    disabled={isRegSubmitting}
                  >
                    {isRegSubmitting ? 'Creating Account...' : 'Create Account'}
                  </button>
                </form>
              </>
            )}

            <div className="auth-footer">
              {tab === 'login' ? (
                <>
                  Don’t have an Aurelia account?
                  <button type="button" className="auth-link" onClick={() => setTab('register')}>
                    Create an Account
                  </button>
                </>
              ) : (
                <>
                  Already have an Aurelia account?
                  <button type="button" className="auth-link" onClick={() => setTab('login')}>
                    Sign In
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div className="auth-modal-overlay" onClick={() => setForgotOpen(false)}>
          <div className="auth-modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="auth-modal-close"
              onClick={() => setForgotOpen(false)}
              aria-label="Close modal"
            >
              <X size={20} />
            </button>

            {forgotSent ? (
              <div style={{ textAlign: 'center', padding: '10px 0' }}>
                <CheckCircle2
                  size={40}
                  style={{ color: 'var(--gold)', margin: '0 auto 12px' }}
                />
                <h3>Password Reset Sent</h3>
                <p>
                  Instructions to reset your password have been dispatched to{' '}
                  <b>{forgotEmail}</b>. Please check your inbox and spam folders.
                </p>
                <button
                  type="button"
                  className="btn gold"
                  style={{ width: '100%' }}
                  onClick={() => setForgotOpen(false)}
                >
                  Return to Sign In
                </button>
              </div>
            ) : (
              <div>
                <h3>Reset Your Password</h3>
                <p>
                  Enter the email address registered with your Aurelia account, and our
                  system will send you a secure link to reset your credentials.
                </p>
                <form onSubmit={handleForgotSubmit}>
                  <div className="auth-field" style={{ marginBottom: '16px' }}>
                    <label htmlFor="forgot-email">Email Address</label>
                    <div className="auth-input-wrap">
                      <Mail size={18} className="auth-input-icon" />
                      <input
                        id="forgot-email"
                        type="email"
                        className={`auth-input ${forgotError ? 'error' : ''}`}
                        placeholder="name@example.com"
                        value={forgotEmail}
                        onChange={(e) => {
                          setForgotEmail(e.target.value);
                          if (forgotError) setForgotError('');
                        }}
                      />
                    </div>
                    {forgotError && (
                      <div className="auth-error-msg">
                        <AlertCircle size={14} /> {forgotError}
                      </div>
                    )}
                  </div>
                  <button type="submit" className="btn gold" style={{ width: '100%' }}>
                    Send Reset Link
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}