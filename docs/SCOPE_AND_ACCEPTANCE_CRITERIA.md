# SCOPE_AND_ACCEPTANCE_CRITERIA.md

Status: Approved for hackathon V1
Last updated: 2026-12-04

Every V1 feature has testable acceptance criteria. "Given/When/Then" style is
used where it adds clarity. A criterion is done only when demonstrated in the
running app.

## AC-1 Authentication

- **AC-1.1** A new user can sign up with a valid email and a password of at
  least 8 characters; after confirming via the emailed link they land on the
  app.
- **AC-1.2** Signing up with an existing email shows a clear, non-leaking
  error message.
- **AC-1.3** An existing user can sign in with valid credentials; wrong
  credentials show a generic error.
- **AC-1.4** While unauthenticated, visiting any protected route redirects
  to sign-in. After sign-in, the user is returned to the page they intended.
- **AC-1.5** Sign-out returns the user to the public landing page and
  protected data is no longer reachable.
- **AC-1.6** A signed-in user can request a password reset email and reset
  their password from the link.

## AC-2 Pet profiles

- **AC-2.1** An authenticated user can create a pet with name (required),
  species (required), breed, birth date, sex, weight, notes, and an optional
  photo upload.
- **AC-2.2** The pets list shows only the user's pets, each with photo,
  name, species/breed and age.
- **AC-2.3** The user can select an active pet; dashboard and care screens
  reflect that selection.
- **AC-2.4** The user can edit every pet field and the changes persist
  after reload.
- **AC-2.5** The user can delete a pet; a confirmation dialog is shown and
  the pet disappears from all screens. Deleting a pet removes its related
  records (cascade) per `DATABASE_SCHEMA.md`.

## AC-3 Feeding management

- **AC-3.1** The user can add a feeding entry for the active pet: food
  name, portion, time, days of week.
- **AC-3.2** Feeding entries appear in the daily checklist on their
  scheduled days only.
- **AC-3.3** The user can mark a feeding as done for today; the check
  persists for today and resets the next day.
- **AC-3.4** The user can edit and delete feeding entries; changes are
  reflected immediately.

## AC-4 Walking management

- **AC-4.1** The user can add a walking routine: time, duration in
  minutes, intensity, days of week.
- **AC-4.2** Walks appear in the daily checklist on scheduled days.
- **AC-4.3** The user can log a completed walk for today, and edit/delete
  routines.

## AC-5 Vaccination records

- **AC-5.1** The user can add a vaccination: name, date administered,
  next due date (optional), notes, optional attachment.
- **AC-5.2** Vaccinations due within 30 days are flagged "due soon";
  past-due ones are flagged "overdue" on the dashboard.
- **AC-5.3** The user can edit and delete vaccination records.

## AC-6 Grooming scheduling

- **AC-6.1** The user can add a grooming activity: type, frequency, next
  due date.
- **AC-6.2** Marking grooming done advances the next due date according to
  frequency and logs a completion.
- **AC-6.3** The user can edit and delete grooming activities.

## AC-7 Veterinary appointments

- **AC-7.1** The user can schedule an appointment: date/time, clinic,
  vet name, reason, notes.
- **AC-7.2** Upcoming appointments appear on the dashboard in date order.
- **AC-7.3** The user can mark an appointment completed or cancelled, and
  can edit or delete it.

## AC-8 AI Care Routine Generator

- **AC-8.1** From a pet's profile the user can tap "Generate care routine"
  and receives a proposed daily + weekly routine within 30 seconds, with a
  loading state and a retryable error state.
- **AC-8.2** The proposal is based on the pet's species, breed, age,
  weight, activity level and existing routines, and is rendered as a
  reviewable checklist.
- **AC-8.3** The OpenAI call happens in a server-side Vercel Function; no
  client-side code can read the OpenAI key.

## AC-9 Editable AI-generated checklists

- **AC-9.1** In the review editor the user can rename, re-time, reorder,
  remove, and add items before saving.
- **AC-9.2** "Save & activate" writes the routine as ordinary care tasks;
  they appear on the daily checklist and behave like hand-created tasks
  (edit/delete/completion).
- **AC-9.3** Discarding the proposal changes nothing in the database.

## AC-10 Pet dashboard

- **AC-10.1** The dashboard shows today's checklist across all pets with
  completion toggles.
- **AC-10.2** The dashboard shows the next upcoming appointment and
  due-soon/overdue vaccination badges.
- **AC-10.3** A weekly completion chart (Recharts) renders real data.
- **AC-10.4** Empty states are helpful (no pets → create-first prompt).
- **AC-10.5** All dashboard flows work at 360px width.

## AC-11 Settings

- **AC-11.1** The user can update their display name and see the change
  persist.
- **AC-11.2** The user can sign out from settings.

## Cross-cutting acceptance

- **AC-12.1** Every list screen handles loading, empty, and error states.
- **AC-12.2** All destructive actions require confirmation.
- **AC-12.3** Keyboard-only users can complete every flow; focus is visible.
- **AC-12.4** No secrets or third-party API keys are present in client code.
