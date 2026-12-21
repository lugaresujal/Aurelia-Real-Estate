import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';
import InnerPageBanner from '@/components/layout/InnerPageBanner';
import { useLocationContext } from '@/contexts/LocationContext';
import { confirmPasswordReset, verifyResetToken } from '@/api/auth';
import '@/styles/auth.css';

import puneAuthVideo from '@/assets/images/pune-herosection-updated.mp4';

const DUBAI_AUTH_VIDEO = 'https://binghattiweb.imgix.net/hero-desktop-new-1.mp4';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const { isDubai } = useLocationContext();
  const token = (searchParams.get('token') || '').trim();
  const bgVideo = isDubai ? DUBAI_AUTH_VIDEO : puneAuthVideo;

  const [verifying, setVerifying] = useState(true);
  const [tokenError, setTokenError] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [errors, setErrors] = useState<{
    password?: string;
    confirmPassword?: string;
    general?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resetDone, setResetDone] = useState(false);

  useEffect(() => {
    let active = true;
    if (!token) {
      setTokenError('No password reset token was found in this link.');
      setVerifying(false);
      return;
    }

    setVerifying(true);
    setTokenError('');
    verifyResetToken(token)
      .then((res) => {
        if (!active) return;
        setMaskedEmail(res.email || '');
      })
      .catch((err) => {
        if (!active) return;
        setTokenError(
          err instanceof Error
            ? err.message
            : 'This password reset link is invalid or has expired.',
        );
      })
      .finally(() => {
        if (active) setVerifying(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const validate = () => {
    const next: typeof errors = {};
    if (!password) {
      next.password = 'Please enter a new password.';
    } else if (password.length < 8) {
      next.password = 'Password must be at least 8 characters.';
    } else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      next.password = 'Password must include both letters and numbers.';
    }

    if (!confirmPassword) {
      next.confirmPassword = 'Please confirm your new password.';
    } else if (confirmPassword !== password) {
      next.confirmPassword = 'Passwords do not match.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || !validate()) return;

    setIsSubmitting(true);
    setErrors({});
    try {
      await confirmPasswordReset({ token, password, confirmPassword });
      setResetDone(true);
    } catch (err) {
      const apiErr = err as {
        message?: string;
        fieldErrors?: Record<string, string>;
        code?: string;
      };
      if (apiErr.fieldErrors) {
        setErrors(apiErr.fieldErrors);
      } else if (
        apiErr.code === 'invalid_token' ||
        apiErr.code === 'used_token' ||
        apiErr.code === 'expired_token'
      ) {
        setTokenError(apiErr.message || 'This reset link is no longer valid.');
      } else {
        setErrors({
          general: apiErr.message || 'Could not reset password. Please try again.',
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <InnerPageBanner
        eyebrow="Account Security"
        title="Reset Your Password"
        sub="Set a new password to regain access to your Aurelia Real Estate membership."
        img={!isDubai ? 'lodha-massimo-1.jpg' : 'binghatti-aquarise-16.webp'}
        pos="center 50%"
        crumbs={[['Home', '/'], ['Sign In', '/login'], ['Reset Password']]}
      />

      <section className="auth-page" style={{ position: 'relative', overflow: 'hidden' }}>
        <video
          key={bgVideo}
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
              <small>Aurelia Membership Security</small>
              <h1>{resetDone ? 'Password Updated' : 'Create New Password'}</h1>
              <p>
                {resetDone
                  ? 'Your credentials have been updated securely.'
                  : maskedEmail
                    ? `Updating password for ${maskedEmail}`
                    : 'Choose a strong password for your Aurelia account.'}
              </p>
            </div>

            {verifying ? (
              <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--mut)' }}>
                Validating your secure reset link…
              </div>
            ) : tokenError ? (
              <div style={{ textAlign: 'center', padding: '12px 0' }}>
                <AlertCircle
                  size={44}
                  style={{ color: '#c62828', margin: '0 auto 14px' }}
                />
                <h2
                  style={{
                    fontFamily: 'Playfair Display, serif',
                    fontSize: '20px',
                    color: 'var(--bur)',
                    marginBottom: '8px',
                  }}
                >
                  Reset Link Unavailable
                </h2>
                <p style={{ fontSize: '14px', color: 'var(--mut)', marginBottom: '22px' }}>
                  {tokenError}
                </p>
                <Link
                  to="/login"
                  className="btn gold"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  <ArrowLeft size={16} /> Back to Sign In
                </Link>
              </div>
            ) : resetDone ? (
              <div style={{ textAlign: 'center', padding: '12px 0' }}>
                <CheckCircle2
                  size={48}
                  style={{ color: 'var(--gold)', margin: '0 auto 14px' }}
                />
                <h2
                  style={{
                    fontFamily: 'Playfair Display, serif',
                    fontSize: '22px',
                    color: 'var(--bur)',
                    marginBottom: '8px',
                  }}
                >
                  Password Reset Complete
                </h2>
                <p style={{ fontSize: '14px', color: 'var(--mut)', marginBottom: '22px' }}>
                  You can now sign in to Aurelia using your new password.
                </p>
                <Link
                  to="/login"
                  className="btn gold"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  Sign In Now
                </Link>
              </div>
            ) : (
              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                {errors.general && (
                  <div
                    className="auth-error-msg"
                    style={{
                      padding: '10px 12px',
                      background: 'rgba(198, 40, 40, 0.08)',
                      borderRadius: '8px',
                    }}
                  >
                    <AlertCircle size={15} /> {errors.general}
                  </div>
                )}

                <div className="auth-field">
                  <label htmlFor="reset-password">New Password</label>
                  <div className="auth-input-wrap">
                    <Lock size={18} className="auth-input-icon" />
                    <input
                      id="reset-password"
                      type={showPw ? 'text' : 'password'}
                      className={`auth-input has-toggle ${errors.password ? 'error' : ''}`}
                      placeholder="Min. 8 chars (letters & numbers)"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (errors.password) setErrors({ ...errors, password: undefined });
                      }}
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

                <div className="auth-field">
                  <label htmlFor="reset-confirm-password">Confirm New Password</label>
                  <div className="auth-input-wrap">
                    <Lock size={18} className="auth-input-icon" />
                    <input
                      id="reset-confirm-password"
                      type={showConfirmPw ? 'text' : 'password'}
                      className={`auth-input has-toggle ${
                        errors.confirmPassword ? 'error' : ''
                      }`}
                      placeholder="Re-enter your new password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (errors.confirmPassword) {
                          setErrors({ ...errors, confirmPassword: undefined });
                        }
                      }}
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
                  {errors.confirmPassword && (
                    <div className="auth-error-msg">
                      <AlertCircle size={14} /> {errors.confirmPassword}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="btn gold auth-submit-btn"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Updating Password...' : 'Update Password'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
