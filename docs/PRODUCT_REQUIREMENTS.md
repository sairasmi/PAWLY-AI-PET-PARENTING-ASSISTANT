# PRODUCT_REQUIREMENTS.md

Status: Approved for hackathon V1
Last updated: 2026-12-04

## 1. Problem statement

Pet owners juggle their pets' care across memory, sticky notes, spreadsheets
and disconnected apps. Feeding times drift, vaccinations get missed, grooming
and vet visits are booked late, and nobody has one clear view of "what does
my pet need today?". Generic to-do apps do not understand pet-care rhythms
(species, breed, age, weight, diet), and they do not generate sensible
routines for you.

Pawly solves this with pet-aware profiles plus an AI Care Routine Generator
that produces editable daily and weekly care checklists, all surfaced through
a calm daily dashboard.

## 2. Product objectives

1. Give every pet a complete, editable profile in under two minutes.
2. Make today's care obligations visible at a glance.
3. Generate a personalized care routine with AI in one tap, always editable
   before it is saved.
4. Keep feeding, walking, grooming, vaccination and vet-appointment records
   organized per pet.
5. Feel premium, calm and trustworthy — Botanical Calm design language.

## 3. Target users

- **Primary:** Busy dog and cat owners who want structure for daily care.
- **Secondary:** Multi-pet households coordinating routines across pets.
- **Tertiary (adjacent):** Shared-care households where routines help
  family members stay consistent.

## 4. Functional requirements

### FR-1 Authentication
- Email/password sign-up with email confirmation.
- Email/password sign-in and sign-out.
- Protected routes: unauthenticated users are redirected to sign-in.
- Password reset via Supabase Auth email flow.

### FR-2 Pet profiles
- Create a pet with: name, species (dog/cat/other), breed, birth date,
  sex, weight, photo (Supabase Storage), short notes.
- List all of the user's pets; select an active pet.
- Edit and delete (soft-delete preferred) a pet profile.

### FR-3 Feeding management
- Create/edit/delete feeding schedule entries per pet: food name, portion
  size, time of day, recurrence (daily / specific weekdays).
- Mark a feeding as completed for a given day.

### FR-4 Walking management
- Create/edit/delete walking routines per pet: time, duration, intensity,
  recurrence.
- Log completed walks.

### FR-5 Vaccination records
- Record vaccinations per pet: vaccine name, date administered, next due
  date, vet/clinic notes, document/photo attachment (Storage).
- Highlight overdue and due-soon vaccinations.

### FR-6 Grooming scheduling
- Create/edit/delete grooming activities per pet: type (bath, nails,
  brushing, teeth, other), frequency, next due date.
- Mark grooming as done; next due date advances automatically.

### FR-7 Veterinary appointments
- Schedule appointments per pet: date/time, clinic, vet name, reason,
  notes, status (scheduled/completed/cancelled).
- Upcoming appointments appear on the dashboard.

### FR-8 AI Care Routine Generator
- One-tap generation of a daily and weekly care routine for a pet, based on
  species, breed, age, weight, activity level, diet notes and any existing
  routines.
- The AI returns a structured proposal; the user reviews and edits it in a
  checklist editor; the user explicitly saves/activates it.
- Generation happens server-side in a Vercel Function; the OpenAI
  key is never exposed to the client.

### FR-9 Editable AI-generated checklists
- AI-generated routine items are editable before activation: rename,
  reorder, change time, remove items, add custom items.
- Activated routines become ordinary care tasks on the pet's schedule and
  can be edited or removed like any other task.

### FR-10 Pet dashboard
- Per-user dashboard showing: today's care checklist across pets,
  upcoming appointments, due/overdue vaccinations, completion stats for
  the week (Recharts), and quick links.

### FR-11 Settings
- Update display name.
- Sign out. Delete account is out of scope for V1.

## 5. Non-functional requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Usable on mobile-first responsive layouts from 360px width up. |
| NFR-2 | Accessible: semantic HTML, keyboard navigation, visible focus, WCAG AA contrast for text. |
| NFR-3 | AI generation returns a validated proposal in under 30 seconds (p95) or shows a retryable error. |
| NFR-4 | All pet data is private to the owning user (RLS-enforced). |
| NFR-5 | No secrets in client code or repository. |
| NFR-6 | TypeScript strict mode; no `any` in new feature code. |
| NFR-7 | Page interactions feel responsive; lists render optimistically or with skeletons, not spinners-then-blank. |
| NFR-8 | Restrained, purposeful motion; respects `prefers-reduced-motion`. |

## 6. In-scope features (V1)

1. Authentication (email/password).
2. Multiple pet profiles with photos.
3. Feeding management.
4. Walking management.
5. Vaccination records.
6. Grooming scheduling.
7. Veterinary appointments.
8. AI Care Routine Generator.
9. Editable AI-generated checklists.
10. Pet dashboard.

## 7. Out-of-scope features (V1)

- GPS tracking / location services.
- Wearable integrations.
- Telemedicine.
- Product marketplace.
- Social community features.
- Payments / subscriptions.
- Multi-language support.
- Admin portal.

## 8. Future considerations (not V1)

Reminders/notifications, multi-user shared households, pet sitter hand-off
views, and enriched AI insights are candidates for post-hackathon work but
must not leak into V1 implementation.
