import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Leaf, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { signupSchema, type SignupFormValues } from './schemas';
import { useAuth } from './AuthProvider';
import { AuthLayout } from './AuthLayout';
import { PasswordInput } from './PasswordInput';
import { friendlyAuthError } from './authErrors';

interface FormErrors {
  fullName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  form?: string;
}

export function SignupPage() {
  const { supabase } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState<SignupFormValues>({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<false | 'signed-in' | 'confirm-email'>(false);

  function update<K extends keyof SignupFormValues>(key: K, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrors({});

    const parsed = signupSchema.safeParse(values);
    if (!parsed.success) {
      const fieldErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FormErrors;
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }
      setErrors(fieldErrors);
      return;
    }

    if (!supabase) {
      setErrors({ form: 'The app is not connected yet. Please try again later.' });
      return;
    }

    setSubmitting(true);
    const { data, error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: { display_name: parsed.data.fullName },
      },
    });

    if (error) {
      setSubmitting(false);
      setErrors({ form: friendlyAuthError(error.message) });
      return;
    }

    // With email confirmation off (the current project setting) Supabase
    // returns a session straight away. If confirmation is ever switched on,
    // there is no session yet: ask the user to confirm instead of sending
    // them to a dashboard the guard would bounce them out of.
    if (!data.session) {
      setSubmitting(false);
      setSuccess('confirm-email');
      return;
    }
    setSuccess('signed-in');
    setTimeout(() => navigate('/app/dashboard', { replace: true }), 900);
  }

  return (
    <AuthLayout>
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
          <Leaf className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-primary">
          Create your account
        </h1>
        <p className="mt-2 text-sm leading-6 text-foreground/70">
          Start giving every pet the calm, organised care they deserve.
        </p>
      </div>

      {success === 'confirm-email' ? (
        <div className="space-y-4 rounded-2xl border border-success/30 bg-success/10 p-4 text-center text-sm text-success-foreground">
          <p className="font-medium">Check your email to confirm your account.</p>
          <p>
            We sent a link to <span className="font-medium">{values.email.trim()}</span>. Open it, then{' '}
            <Link to="/login" className="font-medium underline underline-offset-4">
              sign in
            </Link>
            .
          </p>
        </div>
      ) : success ? (
        <div className="rounded-2xl border border-success/30 bg-success/10 p-4 text-center text-sm font-medium text-success-foreground">
          Your account is ready. Taking you to your dashboard…
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              name="fullName"
              autoComplete="name"
              placeholder="Alex Rivera"
              value={values.fullName}
              onChange={(e) => update('fullName', e.target.value)}
              aria-invalid={Boolean(errors.fullName)}
              aria-describedby={errors.fullName ? 'fullName-error' : undefined}
            />
            {errors.fullName && (
              <p id="fullName-error" className="text-sm text-destructive">{errors.fullName}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={values.email}
              onChange={(e) => update('email', e.target.value)}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
            />
            {errors.email && (
              <p id="email-error" className="text-sm text-destructive">{errors.email}</p>
            )}
          </div>

          <PasswordInput
            id="password"
            label="Password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={values.password}
            onChange={(value) => update('password', value)}
            error={errors.password}
          />

          <PasswordInput
            id="confirmPassword"
            label="Confirm password"
            autoComplete="new-password"
            placeholder="Repeat your password"
            value={values.confirmPassword}
            onChange={(value) => update('confirmPassword', value)}
            error={errors.confirmPassword}
          />

          {errors.form && (
            <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {errors.form}
            </p>
          )}

          <Button type="submit" disabled={submitting} className="w-full rounded-full">
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Creating your account…
              </>
            ) : (
              'Create account'
            )}
          </Button>

          <p className="text-center text-sm text-foreground/70">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
              Log in
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
