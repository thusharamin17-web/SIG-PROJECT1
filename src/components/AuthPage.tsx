import { useState, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { DialogBox } from './DialogBox';
import { PixelButton } from './PixelButton';

type AuthMode = 'signin' | 'signup';

interface FormErrors {
  username?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthPage() {
  const {
    signIn,
    signUp,
    resetPassword,
    isConfigured,
    missingKeys,
    error,
    clearError,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setFieldErrors({});
    setInfoMessage(null);
    clearError();
  };

  const validate = (): boolean => {
    const errors: FormErrors = {};
    const trimmedEmail = email.trim();

    if (mode === 'signup') {
      const trimmedName = username.trim();
      if (!trimmedName) {
        errors.username = 'Enter your Trainer name!';
      } else if (trimmedName.length < 2 || trimmedName.length > 24) {
        errors.username = 'Must be between 2 and 24 characters.';
      }
    }

    if (!trimmedEmail) {
      errors.email = 'Enter your email address!';
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      errors.email = 'That does not look like a valid email.';
    }

    if (!password) {
      errors.password = 'Enter your password!';
    } else if (password.length < 6) {
      errors.password = 'Password needs at least 6 characters.';
    }

    if (mode === 'signup') {
      if (!confirmPassword) {
        errors.confirmPassword = 'Confirm your password!';
      } else if (confirmPassword !== password) {
        errors.confirmPassword = 'Passwords do not match!';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInfoMessage(null);
    clearError();

    if (!validate()) return;

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signIn(email, password);
      } else {
        await signUp(email, password, username);
      }
    } catch {
      // Friendly error message is already stored in AuthContext
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    setInfoMessage(null);
    clearError();
    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setFieldErrors({ email: 'Enter a valid email to reset password.' });
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword(trimmedEmail);
      setInfoMessage('Password reset link sent! Check your inbox.');
    } catch {
      // Handled via AuthContext error state
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DialogBox showArrow>
      <div
        className="mode-tabs"
        role="tablist"
        aria-label="Authentication mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signin'}
          className={`mode-tab ${mode === 'signin' ? 'active' : ''}`}
          onClick={() => switchMode('signin')}
        >
          <span className="cursor" aria-hidden="true">
            ▶
          </span>
          SIGN IN
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signup'}
          className={`mode-tab ${mode === 'signup' ? 'active' : ''}`}
          onClick={() => switchMode('signup')}
        >
          <span className="cursor" aria-hidden="true">
            ▶
          </span>
          NEW TRAINER
        </button>
      </div>

      {!isConfigured && (
        <div className="status-banner info" role="alert">
          Firebase env keys missing. Copy <code>.env.example</code> to{' '}
          <code>.env.local</code> and add:
          <ul className="env-keys-list">
            {missingKeys.map((key) => (
              <li key={key}>{key}</li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <div className="status-banner error" role="alert">
          ! {error}
        </div>
      )}

      {infoMessage && (
        <div className="status-banner success" role="status">
          ★ {infoMessage}
        </div>
      )}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {mode === 'signup' && (
          <div className="field-group">
            <label htmlFor="trainer-username" className="field-label">
              TRAINER NAME
              <span className="field-hint">2–24 CHARS</span>
            </label>
            <input
              id="trainer-username"
              type="text"
              className={`pixel-input ${fieldErrors.username ? 'invalid' : ''}`}
              placeholder="e.g. Red"
              value={username}
              maxLength={24}
              autoComplete="username"
              disabled={submitting}
              onChange={(e) => {
                setUsername(e.target.value);
                if (fieldErrors.username) {
                  setFieldErrors((prev) => ({ ...prev, username: undefined }));
                }
              }}
            />
            {fieldErrors.username && (
              <p className="field-error" role="alert">
                {fieldErrors.username}
              </p>
            )}
          </div>
        )}

        <div className="field-group">
          <label htmlFor="trainer-email" className="field-label">
            EMAIL
          </label>
          <input
            id="trainer-email"
            type="email"
            className={`pixel-input ${fieldErrors.email ? 'invalid' : ''}`}
            placeholder="trainer@pokeblocks.app"
            value={email}
            autoComplete="email"
            disabled={submitting}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }
            }}
          />
          {fieldErrors.email && (
            <p className="field-error" role="alert">
              {fieldErrors.email}
            </p>
          )}
        </div>

        <div className="field-group">
          <label htmlFor="trainer-password" className="field-label">
            PASSWORD
            <span className="field-hint">MIN 6 CHARS</span>
          </label>
          <div className="password-wrapper">
            <input
              id="trainer-password"
              type={showPassword ? 'text' : 'password'}
              className={`pixel-input ${fieldErrors.password ? 'invalid' : ''}`}
              placeholder="••••••"
              value={password}
              autoComplete={
                mode === 'signin' ? 'current-password' : 'new-password'
              }
              disabled={submitting}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'HIDE' : 'SHOW'}
            </button>
          </div>
          {fieldErrors.password && (
            <p className="field-error" role="alert">
              {fieldErrors.password}
            </p>
          )}
        </div>

        {mode === 'signup' && (
          <div className="field-group">
            <label htmlFor="trainer-confirm" className="field-label">
              CONFIRM PASSWORD
            </label>
            <input
              id="trainer-confirm"
              type={showPassword ? 'text' : 'password'}
              className={`pixel-input ${
                fieldErrors.confirmPassword ? 'invalid' : ''
              }`}
              placeholder="••••••"
              value={confirmPassword}
              autoComplete="new-password"
              disabled={submitting}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    confirmPassword: undefined,
                  }));
                }
              }}
            />
            {fieldErrors.confirmPassword && (
              <p className="field-error" role="alert">
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>
        )}

        <PixelButton type="submit" variant="primary" disabled={submitting}>
          {submitting
            ? mode === 'signin'
              ? 'CONNECTING...'
              : 'REGISTERING...'
            : mode === 'signin'
            ? '▶ START SESSION'
            : '▶ CREATE ACCOUNT'}
        </PixelButton>
      </form>

      <div className="form-footer">
        {mode === 'signin' && (
          <button
            type="button"
            className="text-link-btn"
            onClick={handleResetPassword}
            disabled={submitting || !isConfigured}
          >
            FORGOT PASSWORD?
          </button>
        )}
        <p className="persistence-note">
          Auto-login stays active on this device
        </p>
      </div>
    </DialogBox>
  );
}
