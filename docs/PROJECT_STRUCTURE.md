# PROJECT_STRUCTURE.md

Status: Approved for hackathon V1
Last updated: 2026-12-04

Feature-based modular architecture. Directories are created when first
needed; empty folders are not committed.

```
pawly/
├── docs/                          # All product & engineering documentation
│
├── public/
│   ├── images/                    # Static images (landing, illustrations)
│   └── icons/                     # Favicons, PWA icons
│
├── src/
│   ├── app/
│   │   ├── router.tsx             # Route definitions (public + protected groups)
│   │   └── providers.tsx          # QueryClient, Router, Toaster providers
│   │
│   ├── assets/                    # Bundled assets imported by code
│   │
│   ├── components/
│   │   ├── ui/                    # shadcn/ui primitives (generated)
│   │   ├── layout/                # AppShell, Sidebar, Header, AuthGuard, PageHeader
│   │   └── shared/                # Cross-feature presentational components
│   │                              # (EmptyState, StatCard, SpeciesIcon, ConfirmDialog…)
│   │
│   ├── features/                  # One folder per product feature
│   │   ├── auth/
│   │   │   ├── components/        # SignInForm, SignUpForm, ResetPasswordForm
│   │   │   ├── hooks/             # useSession, useSignIn, useSignOut…
│   │   │   ├── services/          # auth-api.ts (supabase.auth calls)
│   │   │   ├── schemas/           # Zod: signInSchema, signUpSchema…
│   │   │   └── types/
│   │   ├── dashboard/             # Dashboard page + widgets
│   │   ├── pets/                  # Pet list, create/edit, pet context
│   │   ├── care/                  # Feeding + walking + daily checklist
│   │   ├── health/                # Vaccinations: service, hooks, status, schemas, components/, pages/
│   │   ├── grooming/              # Grooming sessions: service, hooks, status, schemas, components/, pages/
│   │   ├── appointments/          # Vet appointments: service, hooks, status, schemas, components/, pages/
│   │   ├── ai-care-planner/       # Generator, review editor, activation
│   │   └── settings/              # Profile settings
│   │
│   ├── hooks/                     # Cross-feature hooks (useMediaQuery…)
│   │
│   ├── lib/
│   │   ├── supabase/              # Client factory, typed helpers
│   │   ├── validation/            # Shared Zod primitives (uuid, time, weight…)
│   │   └── date/                  # date-fns helpers (recurrence, due-date math)
│   │
│   ├── services/                  # Cross-feature service helpers
│   │
│   ├── styles/
│   │   ├── globals.css            # Reset, base typography, focus styles
│   │   └── theme.css              # Botanical Calm semantic tokens
│   │
│   └── types/                     # Shared TS types (database.ts, domain.ts)
│
├── supabase/
│   ├── migrations/                # SQL migrations, applied in order
│   └── verification/              # RLS verification SQL
│
├── api/
│   ├── generate-care-plan.ts      # Vercel Function: OpenAI proposal
│   └── activate-care-plan.ts      # Vercel Function: validated routine activation
│
├── .env.example                   # Placeholders only
├── .gitignore
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

## Responsibilities and rules

- **features/** — a feature owns everything only it needs. Features may
  import from `components/shared`, `lib`, `types`, and their own subtree;
  never from another feature's internals. If two features need the same
  thing, promote it to `shared`/`lib`.
- **components/ui** — generated shadcn/ui files; customized only through
  theme tokens, not edited into one-off widgets.
- **lib/supabase** — the only module allowed to create the Supabase
  client; features import the shared client from here.
- **styles/theme.css** — the only place raw brand hex values appear. All
  components consume semantic Tailwind classes (`bg-card`, `text-muted-foreground`).
- **File naming** — components in `PascalCase.tsx`, hooks `useX.ts`,
  services `*-api.ts`, schemas `*-schema.ts`, plain utilities `camelCase.ts`.

## Phase 1 status

Phase 1 creates: `docs/`, the style/token foundation (`styles/`,
`theme.css`, `globals.css`), `lib/` placeholders with real content in
later phases, and the app entry wiring (`app/`, `main.tsx`). Feature
folders gain files in their implementation phases.
