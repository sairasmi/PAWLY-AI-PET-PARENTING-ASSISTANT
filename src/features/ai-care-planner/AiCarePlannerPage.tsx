import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  PawPrint,
  Plus,
  RefreshCw,
  Sparkles,
  Stethoscope,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { usePets } from '@/features/pets/hooks';
import { CARE_QUERY_KEYS } from '@/features/care/hooks';
import { DaysField } from '@/features/care/components/ScheduleFormControls';
import { CATEGORY_LABELS } from '@/features/care/types';
import { localDateString } from '@/features/care/service';
import { cn } from '@/lib/utils';
import { activateCarePlan, generateCarePlan, PlannerError } from './api';
import {
  CARE_CATEGORIES,
  PLAN_LIMITS,
  PRIORITIES,
  isoToWeekdayNames,
  planTaskSchema,
  weekdayNamesToIso,
  type ActivateResponse,
  type CarePlan,
  type PlanPriority,
  type PlanTask,
} from './contract';

const EXAMPLE_PROMPTS = [
  'Create a daily routine for my dog',
  'Build a weekly grooming and exercise plan',
  'Help organize feeding and walking times',
  'Create a routine for a low-activity indoor cat',
];

const PRIORITY_LABELS: Record<PlanPriority, string> = { low: 'Low', medium: 'Medium', high: 'High' };
const PRIORITY_STYLES: Record<PlanPriority, string> = {
  low: 'bg-secondary/20 text-foreground/80',
  medium: 'bg-honey/30 text-foreground',
  high: 'bg-accent/20 text-foreground',
};

const fieldClasses =
  'min-h-[44px] rounded-[10px] border-border bg-background text-foreground focus-visible:ring-2 focus-visible:ring-ring';

interface DraftTask {
  key: string;
  origin: 'ai' | 'manual';
  title: string;
  description: string;
  category: PlanTask['category'];
  time: string;
  days: number[];
  priority: PlanPriority;
  reason: string | null;
}

let keyCounter = 0;
function nextKey() {
  keyCounter += 1;
  return `draft-${keyCounter}`;
}

function toDraft(task: PlanTask): DraftTask {
  return {
    key: nextKey(),
    origin: 'ai',
    title: task.title,
    description: task.description ?? '',
    category: task.category,
    time: task.scheduled_time ?? '',
    days: weekdayNamesToIso(task.recurrence),
    priority: task.priority,
    reason: task.reason,
  };
}

function blankDraft(): DraftTask {
  return {
    key: nextKey(),
    origin: 'manual',
    title: '',
    description: '',
    category: 'custom',
    time: '',
    days: [1, 2, 3, 4, 5, 6, 7],
    priority: 'medium',
    reason: null,
  };
}

function draftToTask(draft: DraftTask) {
  return planTaskSchema.safeParse({
    title: draft.title,
    description: draft.description.trim() ? draft.description : null,
    category: draft.category,
    scheduled_time: draft.time || null,
    recurrence: isoToWeekdayNames(draft.days),
    priority: draft.priority,
    reason: draft.reason,
  });
}

export function AiCarePlannerPage() {
  const [searchParams] = useSearchParams();
  const { data: pets, isPending: petsPending } = usePets();
  const queryClient = useQueryClient();

  const [petId, setPetId] = useState(searchParams.get('petId') ?? '');
  const [instruction, setInstruction] = useState('');
  const [extraContext, setExtraContext] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const [plan, setPlan] = useState<CarePlan | null>(null);
  const [planTitle, setPlanTitle] = useState('');
  const [drafts, setDrafts] = useState<DraftTask[]>([]);
  const [draftErrors, setDraftErrors] = useState<Record<string, string>>({});
  const [edited, setEdited] = useState(false);
  const [saved, setSaved] = useState<ActivateResponse | null>(null);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const inFlight = useRef(false);

  // Default to the first pet once pets load (or if the chosen one is gone).
  useEffect(() => {
    if (!pets?.length) return;
    if (!pets.some((pet) => pet.id === petId)) setPetId(pets[0].id);
  }, [pets, petId]);

  const selectedPet = pets?.find((pet) => pet.id === petId) ?? null;

  const generate = useMutation({
    mutationFn: generateCarePlan,
    onSuccess: (result) => {
      setPlan(result);
      setPlanTitle(result.plan_title);
      setDrafts(result.tasks.map(toDraft));
      setDraftErrors({});
      setEdited(false);
      setSaved(null);
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });

  const approve = useMutation({
    mutationFn: activateCarePlan,
    onSuccess: (result) => {
      setSaved(result);
      for (const key of Object.values(CARE_QUERY_KEYS)) {
        queryClient.invalidateQueries({ queryKey: key });
      }
    },
  });

  function runGenerate() {
    if (inFlight.current || generate.isPending) return; // duplicate-request guard
    const text = instruction.trim();
    if (!petId) {
      setInputError('Choose a pet first.');
      return;
    }
    if (text.length < PLAN_LIMITS.instructionMin) {
      setInputError('Tell the planner what you need — or pick an example below.');
      return;
    }
    setInputError(null);
    inFlight.current = true;
    generate.mutate({
      petId,
      instruction: text,
      extraContext: extraContext.trim(),
      today: localDateString(new Date()),
    });
  }

  function onGenerateClick() {
    if (plan && !saved && edited) {
      setConfirmRegenerate(true);
      return;
    }
    runGenerate();
  }

  function changePet(next: string) {
    setPetId(next);
    // A plan is specific to one pet; drop it when the pet changes.
    setPlan(null);
    setDrafts([]);
    setSaved(null);
    generate.reset();
    approve.reset();
  }

  function updateDraft(key: string, patch: Partial<DraftTask>) {
    setDrafts((prev) => prev.map((d) => (d.key === key ? { ...d, ...patch } : d)));
    setDraftErrors((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setEdited(true);
  }

  function removeDraft(key: string) {
    setDrafts((prev) => prev.filter((d) => d.key !== key));
    setEdited(true);
  }

  function addDraft() {
    if (drafts.length >= PLAN_LIMITS.maxApprovedTasks) return;
    setDrafts((prev) => [...prev, blankDraft()]);
    setEdited(true);
  }

  function onApprove() {
    if (!plan || approve.isPending) return;
    const errors: Record<string, string> = {};
    const tasks: PlanTask[] = [];
    for (const draft of drafts) {
      const parsed = draftToTask(draft);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const field = String(issue?.path[0] ?? '');
        errors[draft.key] =
          field === 'title'
            ? `Give the task a name (max ${PLAN_LIMITS.titleMax} characters).`
            : field === 'description'
              ? `Keep the description under ${PLAN_LIMITS.descriptionMax} characters.`
              : field === 'scheduled_time'
                ? 'Use a valid time, or leave it empty for any time.'
                : 'Please check this task.';
      } else {
        tasks.push(parsed.data);
      }
    }
    setDraftErrors(errors);
    if (Object.keys(errors).length || tasks.length === 0) return;
    approve.mutate({ petId: plan.pet_id, tasks });
  }

  if (petsPending) {
    return (
      <PageFrame>
        <div className="h-64 animate-pulse rounded-2xl bg-secondary/20" aria-label="Loading" />
      </PageFrame>
    );
  }

  if (!pets?.length) {
    return (
      <PageFrame>
        <EmptyState
          icon={PawPrint}
          title="Add a pet to start planning"
          description="The AI Care Planner builds routines from your pet's profile, schedules and records."
          actionLabel="Add a pet"
          actionTo="/app/pets/new"
        />
      </PageFrame>
    );
  }

  const generateError = generate.error instanceof PlannerError ? generate.error : generate.error ? new PlannerError('internal_error', 'Something went wrong. Please try again.') : null;
  const approveError = approve.error instanceof PlannerError ? approve.error : approve.error ? new PlannerError('save_failed', "We couldn't save your tasks. Please try again.") : null;

  return (
    <PageFrame>
      {/* ---------------- Request form ---------------- */}
      <section aria-labelledby="planner-request" className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
        <h2 id="planner-request" className="font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
          What would you like help with?
        </h2>
        <form
          className="mt-5 space-y-5"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onGenerateClick();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="planner-pet">Pet</Label>
            <Select value={petId} onValueChange={changePet} disabled={generate.isPending || approve.isPending}>
              <SelectTrigger id="planner-pet" className={cn(fieldClasses, 'sm:max-w-xs')}>
                <SelectValue placeholder="Choose a pet" />
              </SelectTrigger>
              <SelectContent>
                {pets.map((pet) => (
                  <SelectItem key={pet.id} value={pet.id}>
                    {pet.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="planner-instruction">Your request</Label>
            <Textarea
              id="planner-instruction"
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              maxLength={PLAN_LIMITS.instructionMax}
              rows={3}
              placeholder={`e.g. Create a calm daily routine for ${selectedPet?.name ?? 'my pet'}`}
              className="rounded-[10px] border-border bg-background text-foreground"
              aria-invalid={Boolean(inputError)}
              aria-describedby="planner-instruction-help"
            />
            <div id="planner-instruction-help" className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>Describe the routine you want. Pawly uses {selectedPet?.name ?? 'your pet'}'s saved profile and records.</span>
              <span>
                {instruction.length}/{PLAN_LIMITS.instructionMax}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 pt-1" aria-label="Example requests">
              {EXAMPLE_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => {
                    setInstruction(prompt);
                    setInputError(null);
                  }}
                  className="min-h-[36px] rounded-full border border-border bg-background px-3 text-left text-xs font-medium text-foreground/80 transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="planner-context">Anything else? (optional)</Label>
            <Textarea
              id="planner-context"
              value={extraContext}
              onChange={(e) => setExtraContext(e.target.value)}
              maxLength={PLAN_LIMITS.contextMax}
              rows={2}
              placeholder="e.g. I work 9–5 on weekdays; she gets bored in the afternoon."
              className="rounded-[10px] border-border bg-background text-foreground"
            />
          </div>

          {inputError ? (
            <p role="alert" className="text-sm font-medium text-destructive">
              {inputError}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={generate.isPending || approve.isPending} className="min-h-[44px] rounded-full px-5">
              {generate.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Generating…
                </>
              ) : plan ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
                  Regenerate plan
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
                  Generate plan
                </>
              )}
            </Button>
            <p className="text-xs text-muted-foreground">Nothing is saved until you approve it.</p>
          </div>
        </form>
      </section>

      <div aria-live="polite" className="space-y-6">
        {generate.isPending ? (
          <div className="flex items-center gap-3 rounded-2xl border border-dashed border-border bg-card/60 p-6 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />
            Building a plan from {selectedPet?.name ?? 'your pet'}'s profile and records… this can take up to 30 seconds.
          </div>
        ) : null}

        {generateError && !generate.isPending ? (
          <div role="alert" className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-medium text-foreground">No plan was generated</p>
              <p className="mt-1 text-sm text-muted-foreground">{generateError.message}</p>
              {generateError.code === 'unauthorized' ? (
                <Link to="/login" className="mt-2 inline-block text-sm font-medium text-primary underline">
                  Sign in again
                </Link>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* ---------------- Review ---------------- */}
        {plan && !generate.isPending ? (
          <section aria-labelledby="plan-review" className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              {saved ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-xs font-semibold text-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                  Approved — saved to {selectedPet?.name ?? 'your pet'}'s care routine
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-honey/30 px-3 py-1 text-xs font-semibold text-foreground">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  AI suggestions — not saved yet
                </span>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6">
              <Label htmlFor="plan-title" className="text-xs uppercase tracking-[0.12em] text-muted-foreground">
                Plan title
              </Label>
              <Input
                id="plan-title"
                value={planTitle}
                onChange={(e) => {
                  setPlanTitle(e.target.value);
                  setEdited(true);
                }}
                maxLength={PLAN_LIMITS.planTitleMax}
                disabled={Boolean(saved)}
                className={cn(fieldClasses, 'mt-1 font-display text-lg font-semibold')}
              />
              <h2 id="plan-review" className="sr-only">
                Review plan
              </h2>
              <p className="mt-4 text-sm leading-6 text-foreground/90">{plan.summary}</p>

              {plan.professional_review_required ? (
                <div className="mt-4 flex items-start gap-3 rounded-xl border border-accent/40 bg-accent/10 p-4">
                  <Stethoscope className="mt-0.5 h-5 w-5 shrink-0 text-foreground" aria-hidden="true" />
                  <p className="text-sm text-foreground">
                    This request touches on health. Pawly can't diagnose or recommend medication — please talk to your vet
                    before changing {selectedPet?.name ?? 'your pet'}'s care.
                  </p>
                </div>
              ) : null}

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <InfoList title="Assumptions" items={plan.assumptions} empty="No assumptions were needed." />
                <InfoList
                  title="Missing information"
                  items={plan.missing_information}
                  empty="Nothing important was missing."
                  tone="warn"
                />
              </div>
              {plan.removed_unsafe_count > 0 ? (
                <p className="mt-4 text-xs text-muted-foreground">
                  {plan.removed_unsafe_count} suggestion{plan.removed_unsafe_count === 1 ? ' was' : 's were'} removed because{' '}
                  {plan.removed_unsafe_count === 1 ? 'it' : 'they'} looked like medical advice.
                </p>
              ) : null}
            </div>

            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-foreground">
                  Tasks ({drafts.length})
                </h3>
                {!saved ? (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={addDraft}
                    disabled={drafts.length >= PLAN_LIMITS.maxApprovedTasks || approve.isPending}
                    className="rounded-full"
                  >
                    <Plus className="mr-1.5 h-4 w-4" aria-hidden="true" />
                    Add a task
                  </Button>
                ) : null}
              </div>

              {drafts.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border bg-card/60 p-6 text-sm text-muted-foreground">
                  {plan.professional_review_required
                    ? 'No routine tasks were suggested for this request. You can add your own tasks, or ask for a general routine.'
                    : 'All tasks were removed. Add a task or regenerate the plan.'}
                </p>
              ) : (
                <ul className="space-y-3">
                  {drafts.map((draft, index) => (
                    <TaskCard
                      key={draft.key}
                      index={index}
                      draft={draft}
                      error={draftErrors[draft.key]}
                      locked={Boolean(saved) || approve.isPending}
                      onChange={(patch) => updateDraft(draft.key, patch)}
                      onRemove={() => removeDraft(draft.key)}
                    />
                  ))}
                </ul>
              )}
            </div>

            <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {plan.disclaimer} The plan title and priorities help you review; approved tasks are saved with their
                time, days, category and description.
              </span>
            </p>

            {approveError ? (
              <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm font-medium text-destructive">
                {approveError.message}
              </div>
            ) : null}

            {saved ? (
              <div className="flex flex-col gap-4 rounded-2xl border border-success/30 bg-success/10 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-medium text-foreground">
                    {saved.inserted > 0
                      ? `${saved.inserted} task${saved.inserted === 1 ? '' : 's'} added to ${selectedPet?.name ?? 'your pet'}'s daily checklist.`
                      : 'These tasks were already in your care routine — nothing new was added.'}
                  </p>
                  {saved.skipped > 0 && saved.inserted > 0 ? (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {saved.skipped} already existed and {saved.skipped === 1 ? 'was' : 'were'} skipped.
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild className="rounded-full">
                    <Link to="/app/care">Open daily checklist</Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-full"
                    onClick={() => {
                      setPlan(null);
                      setDrafts([]);
                      setSaved(null);
                      generate.reset();
                      approve.reset();
                    }}
                  >
                    Plan something else
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  className="rounded-full"
                  disabled={approve.isPending}
                  onClick={onGenerateClick}
                >
                  <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
                  Regenerate
                </Button>
                <Button
                  type="button"
                  onClick={onApprove}
                  disabled={approve.isPending || drafts.length === 0}
                  className="min-h-[44px] rounded-full px-6"
                >
                  {approve.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                      Saving…
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="mr-2 h-4 w-4" aria-hidden="true" />
                      Approve & add {drafts.length} task{drafts.length === 1 ? '' : 's'}
                    </>
                  )}
                </Button>
              </div>
            )}
          </section>
        ) : null}

        {!plan && !generate.isPending && !generateError ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/60 p-6 text-sm text-muted-foreground">
            Your suggested plan will appear here for review. You can edit, remove or add tasks before anything is saved.
          </div>
        ) : null}
      </div>

      <AlertDialog open={confirmRegenerate} onOpenChange={setConfirmRegenerate}>
        <AlertDialogContent className="rounded-card">
          <AlertDialogHeader>
            <AlertDialogTitle>Discard your edits?</AlertDialogTitle>
            <AlertDialogDescription>
              Regenerating replaces the current suggestions, including any changes you made. Nothing has been saved yet.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmRegenerate(false);
                runGenerate();
              }}
            >
              Regenerate
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageFrame>
  );
}

function PageFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <header>
        <h1 className="flex items-center gap-2 font-display text-3xl font-semibold tracking-[-0.02em] text-foreground">
          <Sparkles className="h-6 w-6 text-secondary" aria-hidden="true" />
          AI Care Planner
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Describe what you need and get a suggested routine built from your pet's records. Review and edit it — approved
          tasks join your daily checklist.
        </p>
      </header>
      {children}
    </div>
  );
}

function InfoList({
  title,
  items,
  empty,
  tone = 'neutral',
}: {
  title: string;
  items: string[];
  empty: string;
  tone?: 'neutral' | 'warn';
}) {
  return (
    <div className={cn('rounded-xl border p-4', tone === 'warn' ? 'border-honey/50 bg-honey/10' : 'border-border bg-background')}>
      <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{title}</h4>
      {items.length ? (
        <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-foreground/90">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{empty}</p>
      )}
    </div>
  );
}

function TaskCard({
  index,
  draft,
  error,
  locked,
  onChange,
  onRemove,
}: {
  index: number;
  draft: DraftTask;
  error?: string;
  locked: boolean;
  onChange: (patch: Partial<DraftTask>) => void;
  onRemove: () => void;
}) {
  const id = `task-${draft.key}`;
  return (
    <li
      className={cn(
        'rounded-2xl border bg-card p-4 shadow-card sm:p-5',
        error ? 'border-destructive/50' : 'border-border',
      )}
      aria-label={`Task ${index + 1}${draft.title ? `: ${draft.title}` : ''}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide',
              draft.origin === 'ai' ? 'bg-secondary/20 text-foreground/80' : 'bg-border text-foreground/70',
            )}
          >
            {draft.origin === 'ai' ? <Sparkles className="h-3 w-3" aria-hidden="true" /> : null}
            {draft.origin === 'ai' ? 'Suggested' : 'Added by you'}
          </span>
          <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', PRIORITY_STYLES[draft.priority])}>
            {PRIORITY_LABELS[draft.priority]} priority
          </span>
        </div>
        {!locked ? (
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 text-sm font-medium text-destructive transition-colors hover:bg-destructive/10"
            aria-label={`Remove task ${draft.title || index + 1}`}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Remove
          </button>
        ) : null}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor={`${id}-title`}>Task</Label>
          <Input
            id={`${id}-title`}
            value={draft.title}
            onChange={(e) => onChange({ title: e.target.value })}
            maxLength={PLAN_LIMITS.titleMax}
            disabled={locked}
            placeholder="e.g. Puzzle feeder playtime"
            className={fieldClasses}
          />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor={`${id}-desc`}>Description</Label>
          <Textarea
            id={`${id}-desc`}
            value={draft.description}
            onChange={(e) => onChange({ description: e.target.value })}
            maxLength={PLAN_LIMITS.descriptionMax}
            disabled={locked}
            rows={2}
            className="rounded-[10px] border-border bg-background text-foreground"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`${id}-category`}>Category</Label>
          <Select
            value={draft.category}
            onValueChange={(value) => onChange({ category: value as DraftTask['category'] })}
            disabled={locked}
          >
            <SelectTrigger id={`${id}-category`} className={fieldClasses}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CARE_CATEGORIES.map((category) => (
                <SelectItem key={category} value={category}>
                  {CATEGORY_LABELS[category]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor={`${id}-time`}>Time</Label>
            <Input
              id={`${id}-time`}
              type="time"
              value={draft.time}
              onChange={(e) => onChange({ time: e.target.value })}
              disabled={locked}
              className={fieldClasses}
              aria-describedby={`${id}-time-help`}
            />
            <p id={`${id}-time-help`} className="text-[11px] text-muted-foreground">
              Empty = any time
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`${id}-priority`}>Priority</Label>
            <Select
              value={draft.priority}
              onValueChange={(value) => onChange({ priority: value as PlanPriority })}
              disabled={locked}
            >
              <SelectTrigger id={`${id}-priority`} className={fieldClasses}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITIES.map((priority) => (
                  <SelectItem key={priority} value={priority}>
                    {PRIORITY_LABELS[priority]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className={cn('sm:col-span-2', locked && 'pointer-events-none opacity-70')}>
          <DaysField value={draft.days} onChange={(days) => onChange({ days })} />
        </div>
      </div>

      {draft.reason ? (
        <p className="mt-3 text-xs leading-5 text-muted-foreground">
          <span className="font-semibold text-foreground/80">Why: </span>
          {draft.reason}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-3 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </li>
  );
}
