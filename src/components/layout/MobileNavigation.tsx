import { NavLink, useNavigate } from 'react-router-dom';
import { Loader2, LogOut, Menu, PawPrint, X } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@/features/auth/AuthProvider';
import { cn } from '@/lib/utils';
import { BRAND, NAV_ITEMS } from './navigation';

export function MobileNavigation() {
  const [open, setOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const navigate = useNavigate();
  const { signOut } = useAuth();

  async function handleLogout() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setLogoutError(false);
    try {
      await signOut();
      setOpen(false);
      navigate('/login', { replace: true });
    } catch (cause) {
      console.error('sign out failed', cause);
      setLogoutError(true);
      setIsSigningOut(false);
    }
  }

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open navigation menu"
        aria-expanded={open}
        className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-foreground transition-colors hover:bg-secondary/10"
      >
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>

      {/* Portalled to <body>: the sticky header uses backdrop-blur, which makes
          it the containing block for fixed children, so rendering the drawer
          inside it clipped the panel and overlay to the header's height. */}
      {createPortal(
        <>
          {open ? (
            <div
              className="fixed inset-0 z-50 bg-foreground/40 backdrop-blur-sm"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
          ) : null}

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            aria-hidden={!open}
            className={cn(
              'fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-card shadow-pop transition-transform duration-250 ease-calm lg:hidden',
              open ? 'translate-x-0' : '-translate-x-full pointer-events-none'
            )}
          >
            <div className="flex items-center justify-between px-5 pb-4 pt-5">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary">
                  <PawPrint className="h-4.5 w-4.5 text-background" aria-hidden="true" />
                </div>
                <p className="font-display text-lg font-semibold tracking-[-0.02em] text-primary">{BRAND.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-foreground transition-colors hover:bg-secondary/10"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Mobile navigation" className="space-y-1 px-3 pb-2">
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-[44px] items-center gap-3 rounded-[10px] px-3 text-sm font-medium transition-colors duration-150 ease-calm',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-foreground/70 hover:bg-secondary/10 hover:text-foreground'
                    )
                  }
                >
                  <item.icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="mt-auto border-t border-border px-3 py-4 pb-6">
              {logoutError ? <p className="mb-2 px-3 text-xs text-destructive">Sign out failed. Try again.</p> : null}
              <button
                type="button"
                onClick={handleLogout}
                disabled={isSigningOut}
                className="flex min-h-[44px] w-full items-center gap-3 rounded-[10px] px-3 text-sm font-medium text-muted-foreground transition-colors duration-150 ease-calm hover:bg-secondary/10 hover:text-foreground disabled:cursor-wait disabled:opacity-60"
              >
                {isSigningOut ? <Loader2 className="h-[18px] w-[18px] shrink-0 animate-spin" aria-hidden="true" /> : <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />}
                {isSigningOut ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
          </div>
        </>,
        document.body,
      )}
    </div>
  );
}
