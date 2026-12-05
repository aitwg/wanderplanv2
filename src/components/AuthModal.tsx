import React, { useState, useEffect, useId } from 'react';
import { supabase } from '../services/supabase';
import { X, Mail, Lock, Loader2, LogIn, Eye, EyeOff, ExternalLink } from 'lucide-react';
import { Modal } from './Modal';
import type { ToastType } from './Toast';
import { useI18n } from '../i18n/useI18n';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  onNotify?: (message: string, type: ToastType) => void;
  onBeforeOAuthRedirect?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onNotify,
  onBeforeOAuthRedirect,
}) => {
  const { t } = useI18n();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [oauthFallbackUrl, setOauthFallbackUrl] = useState<string | null>(null);

  const titleId = useId();
  const emailId = useId();
  const passwordId = useId();
  const passwordHintId = useId();

  useEffect(() => {
    if (isOpen) {
      setLoading(false);
      setError(null);
      setShowPassword(false);
      setOauthFallbackUrl(null);
    }
  }, [isOpen]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        onNotify?.(t('auth.signInSuccess'), 'success');
        onSuccess();
        onClose();
      } else {
        const redirectTo = `${window.location.origin}${window.location.pathname}`;
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: redirectTo,
          },
        });
        if (error) throw error;
        onNotify?.(t('auth.signUpSuccess'), 'success');
        onSuccess();
        onClose();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t('auth.genericError');
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    setOauthFallbackUrl(null);

    const isEmbedded = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    const redirectTo = `${window.location.origin}${window.location.pathname}`;

    try {
      onBeforeOAuthRedirect?.();

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            prompt: 'select_account',
          },
          skipBrowserRedirect: isEmbedded,
        },
      });

      if (error) throw error;

      if (isEmbedded && data?.url) {
        const opened = window.open(data.url, '_blank', 'noopener,noreferrer');
        setOauthFallbackUrl(data.url);
        setLoading(false);
        if (!opened) {
          setError(t('auth.popupBlocked'));
        } else {
          onNotify?.(t('auth.openedNewTab'), 'info');
        }
        return;
      }

      if (data?.url) {
        window.setTimeout(() => {
          setOauthFallbackUrl(data.url);
          setLoading(false);
        }, 2500);
      }
    } catch (err: unknown) {
      console.error('Google Login Error:', err);
      const msg = err instanceof Error ? err.message : t('auth.googleError');
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} titleId={titleId} maxWidthClass="sm:max-w-md">
      <div className="p-6 border-b border-gray-100 flex justify-between items-center bg-indigo-50 shrink-0">
        <h1 id={titleId} className="text-xl font-bold text-gray-800 flex items-center gap-2">
          <LogIn className="w-5 h-5 text-indigo-600" aria-hidden="true" />
          {isLogin ? t('auth.welcomeBack') : t('auth.createAccount')}
        </h1>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('auth.closeAria')}
          className="p-2 hover:bg-white/60 rounded-full transition-colors"
        >
          <X className="w-5 h-5 text-gray-500" />
        </button>
      </div>

      <div className="overflow-y-auto p-6 pb-safe">
        {error && (
          <div
            role="alert"
            className="mb-4 p-3 text-sm text-red-700 bg-red-50 rounded-xl border border-red-200"
          >
            {error}
          </div>
        )}

        <div className="mb-6 space-y-2.5">
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full py-3 sm:py-2.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 font-medium rounded-xl transition-all active:scale-95 flex items-center justify-center gap-3 disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin text-gray-500" />
            ) : (
              <>
                <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    fill="#EA4335"
                  />
                </svg>
                <span>{t('auth.continueGoogle')}</span>
              </>
            )}
          </button>

          {oauthFallbackUrl && (
            <a
              href={oauthFallbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2 px-3 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              {t('auth.openGoogleNewTab')}
            </a>
          )}
        </div>

        <div className="relative mb-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-200" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white px-2 text-gray-500 font-medium">{t('auth.orEmail')}</span>
          </div>
        </div>

        <form onSubmit={handleAuth} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor={emailId} className="block text-sm font-medium text-gray-700">
              {t('auth.email')}
            </label>
            <div className="relative">
              <Mail className="w-5 h-5 text-gray-400 absolute left-3 top-3 sm:top-2.5" aria-hidden="true" />
              <input
                id={emailId}
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-4 py-3 sm:py-2 bg-white text-gray-900 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder-gray-400 text-base sm:text-sm"
                placeholder={t('auth.emailPlaceholder')}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={passwordId} className="block text-sm font-medium text-gray-700">
              {t('auth.password')}
            </label>
            {!isLogin && (
              <p id={passwordHintId} className="text-xs text-gray-500">
                {t('auth.passwordHint')}
              </p>
            )}
            <div className="relative">
              <Lock className="w-5 h-5 text-gray-400 absolute left-3 top-3 sm:top-2.5" aria-hidden="true" />
              <input
                id={passwordId}
                type={showPassword ? 'text' : 'password'}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                aria-describedby={!isLogin ? passwordHintId : undefined}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-11 py-3 sm:py-2 bg-white text-gray-900 border border-gray-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all placeholder-gray-400 text-base sm:text-sm"
                placeholder="••••••••"
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                className="absolute right-2.5 top-2.5 sm:top-1.5 p-1 text-gray-400 hover:text-gray-600 rounded-md"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 sm:py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl shadow-lg shadow-indigo-200 transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed mt-4"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : isLogin ? (
              t('auth.logIn')
            ) : (
              t('auth.signUp')
            )}
          </button>

          <div className="text-center text-sm text-gray-500 mt-4 pb-2">
            {isLogin ? t('auth.noAccount') : t('auth.hasAccount')}{' '}
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setError(null);
              }}
              className="text-indigo-600 font-semibold hover:underline"
            >
              {isLogin ? t('auth.switchToSignUp') : t('auth.switchToLogIn')}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
};
