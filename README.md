# Pawly — AI Pet Parenting Assistant

> Better care. Happier paws. Every day.

Pawly is an AI-powered pet care companion that helps pet owners manage their
pets' daily routines: feeding, walking, grooming, vaccinations, and
veterinary appointments. Its signature feature is an **AI Care Routine
Generator** that produces editable daily and weekly care checklists tailored
to each pet.

This is a hackathon V1: a focused, fully functional product — not a
commercial SaaS platform.

## Product objective

Give pet owners a single, calm, trustworthy place to:

- Create and manage multiple pet profiles.
- Manage feeding schedules and walking routines.
- Track vaccination records and grooming activities.
- Schedule veterinary appointments.
- Generate editable daily/weekly care checklists with AI.
- Monitor daily pet-care activity through a dashboard.

## Technology stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide React |
| Routing | React Router |
| Forms & validation | React Hook Form + Zod |
| Data fetching & caching | TanStack Query |
| Backend | Supabase (Auth, PostgreSQL, Storage) + Vercel Functions (`api/`) |
| AI | OpenAI API (server-side only, via Vercel Functions `api/generate-care-plan` and `api/activate-care-plan`) |
| Charts | Recharts |
| Dates | date-fns |

No additional frameworks are introduced without a documented technical
reason (see `DECISIONS_LOG.md`).

## Project structure

A feature-based modular architecture. Full details in `PROJECT_STRUCTURE.md`.

```
pawly/
├── docs/                     # Documentation-first: all product & engineering specs
├── public/                   # Static assets (images, icons)
├── src/
│   ├── app/                  # Router and app-level providers
│   ├── assets/               # Bundled static assets
│   ├── components/
│   │   ├── ui/               # shadcn/ui primitives (generated, lightly customized)
│   │   ├── layout/           # App shell, navigation, page scaffolding
│   │   └── shared/           # Cross-feature presentational components
│   ├── features/             # Feature modules (auth, pets, care, health,
│   │                         # appointments, ai-care-planner, dashboard, settings)
│   ├── hooks/                # Cross-feature React hooks
│   ├── lib/                  # supabase client, validation helpers, date helpers
│   ├── services/             # Cross-feature services
│   ├── styles/               # globals.css, theme.css (Botanical Calm tokens)
│   └── types/                # Shared TypeScript types
├── supabase/
│   ├── migrations/           # SQL migrations (applied in phase order)
│   └── verification/         # RLS verification SQL
├── api/                      # Vercel Functions (AI Care Planner)
├── .env.example              # Placeholder-only environment template
└── README.md
```

## Development approach

Documentation-first, phased delivery:

1. **Phase 1 — Foundation** (this phase): documentation, architecture,
   folder structure, design tokens, skill research. No features.
2. Phase 2 — Design system & app shell.
3. Phase 3 — Database schema & RLS.
4. Phase 4 — Authentication.
5. Phase 5 — Pet profiles.
6. Phase 6 — Care management (feeding, walking, grooming).
7. Phase 7 — Health & appointments.
8. Phase 8 — AI Care Planner.
9. Phase 9 — Dashboard & polish.
10. Phase 10 — Test hardening & demo readiness.

Each phase has entry/exit criteria in `IMPLEMENTATION_PLAN.md` and testable
acceptance criteria in `SCOPE_AND_ACCEPTANCE_CRITERIA.md`.

## Setup overview

1. Clone the repository and install dependencies: `npm install`.
2. Copy `.env.example` to `.env` and fill in the placeholders (see
   `ENVIRONMENT_SETUP.md`). Never commit `.env`.
3. Start the dev server: `npm run dev`.
4. Build for production: `npm run build`.

Supabase and OpenAI configuration happen in later phases; `ENVIRONMENT_SETUP.md`
tracks every variable with safe placeholder values only.
