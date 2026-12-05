import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2, LogOut } from 'lucide-react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/shared/PageHeader';
import { useAuth } from '@/features/auth/AuthProvider';
import { useDisplayName, useProfile } from '@/features/auth/useProfile';

/** Mirrors the profiles.display_name check constraint (non-blank, ≤ 120). */
const displayNameSchema = z
  .string()
  .trim()
  .min(1, 'Please enter a name.')
  .max(120, 'Keep your name under 120 characters.');

export function SettingsPage() {
  const { session, supabase, signOut } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const profile = useProfile();
  const currentName = useDisplayName();
  const userId = session?.user.id;

  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);

  // Fill the field once the profile has loaded.
  useEffect(() => {
    if (!profile.isPending) setName(profile.data?.display_name ?? currentName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.isPending]);

  const save = useMutation({
    mutationFn: async (displayName: string) => {
      if (!supabase || !userId) throw new Error('not signed in');
      const { data, error } = await supabase
        .from('profiles')
        .update({ display_name: displayName })
        .eq('id', userId)
        .select('id');
      if (error) throw error;
      if (!data?.length) throw new Error('profile row missing');
    },
    onSuccess: () => {
      setSaved(true);
      void queryClient.invalidateQueries({ queryKey: ['profile', userId] });
    },
  });

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaved(false);
    const parsed = displayNameSchema.safeParse(name);
    if (!parsed.success) {
      setNameError(parsed.error.issues[0]?.message ?? 'Please enter a name.');
      return;
    }
    setNameError(null);
    save.mutate(parsed.data);
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(false);
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch (cause) {
      console.error('sign out failed', cause);
      setSignOutError(true);
      setSigningOut(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Settings" description="Manage your profile and sign out." />

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Profile</CardTitle>
          <CardDescription>This is the name Pawly greets you with.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" value={session?.user.email ?? ''} readOnly disabled />
            </div>
            <div className="space-y-2">
              <Label htmlFor="displayName">Display name</Label>
              <Input
                id="displayName"
                autoComplete="name"
                maxLength={120}
                value={name}
                disabled={profile.isPending}
                onChange={(e) => {
                  setName(e.target.value);
                  setSaved(false);
                }}
                aria-invalid={Boolean(nameError)}
                aria-describedby={nameError ? 'displayName-error' : undefined}
              />
              {nameError && (
                <p id="displayName-error" className="text-sm text-destructive">
                  {nameError}
                </p>
              )}
            </div>

            {save.isError && (
              <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
                We couldn’t save your name. Please try again.
              </p>
            )}
            {saved && !save.isPending && (
              <p role="status" className="flex items-center gap-2 text-sm font-medium text-success-foreground">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Saved
              </p>
            )}

            <Button type="submit" disabled={save.isPending || profile.isPending}>
              {save.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Saving…
                </>
              ) : (
                'Save changes'
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Sign out</CardTitle>
          <CardDescription>Sign out of Pawly on this device.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button variant="outline" onClick={handleSignOut} disabled={signingOut}>
            {signingOut ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
            )}
            Sign out
          </Button>
          {signOutError && (
            <p role="alert" className="text-sm text-destructive">
              We couldn’t sign you out. Check your connection and try again.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
