import { ReactNode } from 'react';
import { MobileNavigation } from './MobileNavigation';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

interface AppShellProps {
  children: ReactNode;
  actions?: ReactNode;
}

export function AppShell({ children, actions }: AppShellProps) {
  return (
    <div className="flex min-h-screen bg-background">
      <div className="fixed inset-y-0 left-0 z-30 hidden lg:block">
        <Sidebar />
      </div>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:pl-[248px]">
        <div className="lg:hidden">
          <Topbar
            actions={
              <>
                {actions}
                <MobileNavigation />
              </>
            }
          />
        </div>

        <div className="hidden lg:block">
          <Topbar actions={actions} />
        </div>

        <main id="main-content" className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="mx-auto w-full max-w-[1320px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
