import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { resetPasswordSchema, type ResetPasswordFormValues } from './schemas';
import { useAuth } from './AuthProvider';
import { AuthLayout } from './AuthLayout';
import { PasswordInput } from './PasswordInput';
import { friendlyAuthError } from './authErrors';

type Status = 'checking' | 'ready' | 'invalid' | 'done';

type RecoveryLink =
  | { kind: 'none' }
  | { kind: 'error' }
  | { kind: 'code'; code: string }
  | { kind: 'token_hash'; tokenHash: string }
  | { kind: 'implicit' };

/**
 * The URL the app was opened with, captured when this module is evaluated —
 * before the Supabase client reads the recovery tokens from the URL hash and
 * clears them. Only meaningful when the app was opened on /reset-password.
 */
const initialRecoveryLink: RecoveryLink = readRecoveryLink();

function readRecoveryLink(): RecoveryLink {
  if (typeof window === 'undefined') return { kind: 'none' };
  const url = new URL(window.location.href);
  if (url.pathname !== '/reset-password') return { kind: 'none' };
  const hash = new URLSearchParams(url.hash.replace(/^#/, ''));
  const query = url.searchParams;
  if (hash.get('error') || query.get('error')) return { kind: 'error' };
  const code = query.get('code');
  if (code) return { kind: 'code', code };
  const tokenHash = query.get('token_hash');
  if (tokenHash && query.get('type') === 'recovery') return { kind: 'token_hash', tokenHash };
  if (hash.get('type') === 'recovery' && hash.get('access_token')) return { kind: 'implicit' };
  return { kind: 'none' };
}

export function ResetPasswordPage() {
  const { supabase, session, initializing } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState<Status>('checking');
  const [values, setValues] = useState<ResetPasswordFormValues>({ password: '', confirmPassword: '' });
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirmPassword?: string; form?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const link = initialRecoveryLink;
  const exchangeStarted = useRef(false);

  useEffect(() => {
    if (!supabase) {
      setStatus('invalid');
      return;
    }

    // Only the first verdict counts: later session changes (for example the
    // USER_UPDATED event after saving) must not move the page back a step.
    const settle = (ok: boolean) => {
      setStatus((prev) => (prev === 'checking' ? (ok ? 'ready' : 'invalid') : prev));
    };

    switch (link.kind) {
      case 'code':
        if (exchangeStarted.current) break;
        exchangeStarted.current = true;
        // PKCE-style link: exchange the one-time code for a recovery session.
        supabase.auth
          .exchangeCodeForSession(link.code)
          .then(({ error }) => settle(!error))
          .catch(() => settle(false));
        break;
      case 'token_hash':
        if (exchangeStarted.current) break;
        exchangeStarted.current = true;
        supabase.auth
          .verifyOtp({ token_hash: link.tokenHash, type: 'recovery' })
          .then(({ error }) => settle(!error))
          .catch(() => settle(false));
        break;
      case 'implicit':
        // The client has already turned the #access_token into a session
        // during start-up; wait for that to finish.
        if (!initializing) settle(Boolean(session));
        break;
      default:
        // No valid link (expired, already used, or the page was opened directly).
        settle(false);
    }
  }, [supabase, link, initializing, session]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFieldErrors({});

    const parsed = resetPasswordSchema.safeParse(values);
    if (!parsed.success) {
      const errors: typeof fieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as 'password' | 'confirmPassword';
        if (!errors[key]) {
          errors[key] = issue.message;
        }
      }
      setFieldErrors(errors);
      return;
    }

    if (!supabase) {
      setFieldErrors({ form: 'The app is not connected yet. Please try again later.' });
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    setSubmitting(false);

    if (error) {
      setFieldErrors({ form: friendlyAuthError(error.message) });
      return;
    }

    setStatus('done');
    setTimeout(() => navigate('/app/dashboard', { replace: true }), 1200);
  }

  return (
    <AuthLayout>
      {status === 'checking' && (
        <p className="flex items-center justify-center gap-2 py-8 text-sm text-foreground/70">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Checking your reset link…
        </p>
      )}

      {status === 'invalid' && (
        <div className="space-y-5 text-center">
          <h1 className="font-display text-2xl font-semibold tracking-[-0.03em] text-primary">
            This reset link has expired
          </h1>
          <p className="text-sm leading-6 text-foreground/70">
            Password reset links only work once and expire after a while. Request a fresh one and
            it will arrive in moments.
          </p>
          <Button asChild className="rounded-full">
            <Link to="/forgot-password">Request a new link</Link>
          </Button>
        </div>
      )}

      {status === 'ready' && (
        <>
          <div className="mb-8 text-center">
            <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-primary">
              Choose a new password
            </h1>
            <p className="mt-2 text-sm leading-6 text-foreground/70">
              Pick something at least 8 characters long.
            </p>
          </div>
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <PasswordInput
              id="password"
              label="New password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={values.password}
              onChange={(value) => setValues((prev) => ({ ...prev, password: value }))}
              error={fieldErrors.password}
            />
            <PasswordInput
              id="confirmPassword"
              label="Confirm new password"
              autoComplete="new-password"
              placeholder="Repeat your new password"
              value={values.confirmPassword}
              onChange={(value) => setValues((prev) => ({ ...prev, confirmPassword: value }))}
              error={fieldErrors.confirmPassword}
            />
            {fieldErrors.form && (
              <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {fieldErrors.form}
              </p>
            )}
            <Button type="submit" disabled={submitting} className="w-full rounded-full">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Updating password…
                </>
              ) : (
                'Save new password'
              )}
            </Button>
          </form>
        </>
      )}

      {status === 'done' && (
        <p className="py-8 text-center text-sm font-medium text-success-foreground">
          Your password has been updated. Taking you to your dashboard…
        </p>
      )}
    </AuthLayout>
  );
}
