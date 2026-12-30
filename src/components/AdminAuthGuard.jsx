import React, { useState } from 'react';
import { useUser, useClerk, SignInButton } from '@clerk/react';
import {
  Lock,
  AlertCircle,
  ArrowLeft,
  LogOut,
  ShieldCheck
} from 'lucide-react';

const PUBLISHABLE_KEY =
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ||
  import.meta.env.CLERK_PUBLISHABLE_KEY ||
  import.meta.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

const ADMIN_EMAILS = (
  import.meta.env.VITE_ADMIN_EMAILS ||
  import.meta.env.ADMIN_EMAILS ||
  ''
)
  .split(',')
  .map(e => e.trim().toLowerCase())
  .filter(Boolean);

export default function AdminAuthGuard({ children, onClose }) {
  if (!PUBLISHABLE_KEY) {
    return (
      <div className="admin-gate-screen">
        <div className="admin-gate-card">
          <Lock size={32} />
          <h2>Admin Access Restricted</h2>
          <p>Authentication is unavailable.</p>

          <button
            type="button"
            className="admin-gate-secondary-btn"
            onClick={onClose}
          >
            Return to Storefront
          </button>
        </div>
      </div>
    );
  }

  return (
    <AdminAccess onClose={onClose}>
      {children}
    </AdminAccess>
  );
}

function AdminAccess({ children, onClose }) {
  const { isLoaded, isSignedIn, user } = useUser();
  const { signOut } = useClerk();

  if (!isLoaded) {
    return (
      <div className="admin-gate-screen">
        <div className="admin-gate-card">
          <div className="admin-gate-spinner" />
          <p>Verifying administrator credentials...</p>
        </div>
      </div>
    );
  }

  if (!isSignedIn || !user) {
    return (
      <div className="admin-gate-screen">
        <div className="admin-gate-card">
          <Lock size={32} />

          <div className="admin-gate-tag">
            Restricted Access
          </div>

          <h2>Icon Operations HQ</h2>
          <p>Please sign in with your administrator account.</p>

          <div className="admin-gate-actions">
            <SignInButton mode="modal">
              <button
                type="button"
                className="admin-gate-primary-btn"
              >
                <ShieldCheck size={18} />
                Sign In as Administrator
              </button>
            </SignInButton>

            <button
              type="button"
              className="admin-gate-secondary-btn"
              onClick={onClose}
            >
              <ArrowLeft size={16} />
              Return to Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  const email = user.primaryEmailAddress;
  const userEmail = email?.emailAddress?.toLowerCase() || '';

  const isRoleAdmin =
    user.publicMetadata?.role === 'admin';

  const isEmailAdmin =
    email?.verification?.status === 'verified' &&
    ADMIN_EMAILS.includes(userEmail);

  if (!isRoleAdmin && !isEmailAdmin) {
    return (
      <div className="admin-gate-screen">
        <div className="admin-gate-card error">
          <AlertCircle size={32} />

          <h2>Access Denied</h2>
          <p>This account does not have administrator access.</p>

          <div className="admin-gate-actions">
            <button
              type="button"
              className="admin-gate-primary-btn"
              onClick={() => signOut({ redirectUrl: '/' })}
            >
              <LogOut size={16} />
              Sign Out
            </button>

            <button
              type="button"
              className="admin-gate-secondary-btn"
              onClick={onClose}
            >
              Return to Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <PasswordGate key={user.id} onClose={onClose}>
      {children}
    </PasswordGate>
  );
}

function PasswordGate({ children, onClose }) {
  const [password, setPassword] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function verifyPassword(e) {
    e.preventDefault();

    if (!password || loading) return;

    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ password }),
        cache: 'no-store'
      });

      const data = await response.json();

      if (
        response.ok &&
        typeof data.token === 'string' &&
        data.token.length > 0
      ) {
        setPassword('');
        setUnlocked(true);
      } else {
        setError(
          response.status === 401
            ? 'Incorrect password. Please try again.'
            : 'Authentication unavailable.'
        );
        setPassword('');
      }
    } catch {
      setError('Unable to connect to the login server.');
    } finally {
      setLoading(false);
    }
  }

    if (unlocked) {
    return (
      <>
        <button
          type="button"
          className="admin-gate-secondary-btn"
          onClick={() => setUnlocked(false)}
        >
          <Lock size={16} />
          Lock Admin Panel
        </button>

        {children}
      </>
    );
  }

  return (
    <div className="admin-gate-screen">
      <div className="admin-gate-card">
        <div className="admin-gate-icon-wrap lock">
          <Lock size={32} />
        </div>

        <div className="admin-gate-tag">
          Restricted Access
        </div>

        <h2>Icon Operations HQ</h2>

        <p>Enter your administrator password to continue.</p>

        <form onSubmit={verifyPassword}>
          <input
            type="password"
            placeholder="Admin Password"
            aria-label="Admin Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            autoComplete="current-password"
            required
            style={{
              width: '100%',
              padding: '15px 18px',
              border: '1px solid #ddd',
              borderRadius: '12px',
              fontSize: '16px',
              margin: '16px 0',
              boxSizing: 'border-box',
              background: '#fff',
              color: '#111'
            }}
          />

          {error && (
            <p
              role="alert"
              style={{ color: '#dc2626', fontSize: '14px' }}
            >
              {error}
            </p>
          )}

          <div className="admin-gate-actions">
            <button
              type="submit"
              className="admin-gate-primary-btn"
              disabled={loading || !password}
            >
              <ShieldCheck size={18} />
              {loading ? 'Verifying...' : 'Unlock Admin Panel'}
            </button>

            <button
              type="button"
              className="admin-gate-secondary-btn"
              onClick={onClose}
            >
              <ArrowLeft size={16} />
              Return to Storefront
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
