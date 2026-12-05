import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useSaveCareTask } from '../hooks';
import { careTaskSchema, type CareTaskFormValues } from '../schemas';
import type { CareTask } from '../types';
import { isAiTask, visibleTaskNotes } from '../service';
import { DaysField, FormShell, PetSelect, TimeField } from './ScheduleFormControls';

interface FormErrors {
  petId?: string;
  title?: string;
  notes?: string;
  timeOfDay?: string;
  daysOfWeek?: string;
  form?: string;
}

const EMPTY: CareTaskFormValues = {
  petId: '',
  title: '',
  notes: '',
  timeOfDay: '',
  daysOfWeek: [1, 2, 3, 4, 5, 6, 7],
};

export function CareTaskForm({
  task,
  saving,
  triggerLabel,
}: {
  task?: CareTask;
  saving: boolean;
  triggerLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<CareTaskFormValues>(
    task
      ? {
          petId: task.pet_id,
          title: task.title,
          notes: visibleTaskNotes(task.notes) ?? '',
          timeOfDay: task.time_of_day ? task.time_of_day.slice(0, 5) : '',
          daysOfWeek: task.days_of_week,
        }
      : EMPTY,
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const save = useSaveCareTask();

  function set<K extends keyof CareTaskFormValues>(key: K, value: CareTaskFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  async function handleSubmit() {
    const parsed = careTaskSchema.safeParse(values);
    if (!parsed.success) {
      const next: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FormErrors;
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      return;
    }
    try {
      await save.mutateAsync({
        taskId: task?.id,
        input: {
          petId: parsed.data.petId,
          title: parsed.data.title,
          notes: parsed.data.notes || null,
          timeOfDay: parsed.data.timeOfDay || null,
          daysOfWeek: parsed.data.daysOfWeek,
          aiTagged: task ? isAiTask(task) : false,
        },
      });
      setOpen(false);
      setValues(EMPTY);
      setErrors({});
    } catch (cause) {
      console.error('care task save failed', cause);
      setErrors({ form: "We couldn't save that task. Please try again." });
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="rounded-full">
          <Plus className="h-4 w-4" aria-hidden="true" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="rounded-2xl">
        <DialogHeader>
          <DialogTitle className="font-display">
            {task ? 'Edit care task' : 'New care task'}
          </DialogTitle>
          <DialogDescription>
            Custom tasks like “Refill water” or “Brush teeth” appear on the daily checklist.
          </DialogDescription>
        </DialogHeader>
        <FormShell
          title={task ? 'Update the task' : 'New task'}
          submitting={saving || save.isPending}
          submitLabel={task ? 'Save changes' : 'Add task'}
          error={errors.form}
          onSubmit={handleSubmit}
          onCancel={() => setOpen(false)}
        >
          <PetSelect value={values.petId} onChange={(petId) => set('petId', petId)} error={errors.petId} />
          <div className="space-y-2">
            <label htmlFor="task-title" className="text-sm font-medium text-foreground">
              Task
            </label>
            <input
              id="task-title"
              value={values.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="e.g. Refill water bowl"
              className="min-h-[44px] w-full rounded-[10px] border border-border bg-background px-3 text-foreground"
            />
            {errors.title ? <p className="text-sm text-destructive">{errors.title}</p> : null}
          </div>
          <div className="space-y-2">
            <label htmlFor="task-notes" className="text-sm font-medium text-foreground">
              Notes (optional)
            </label>
            <Textarea
              id="task-notes"
              value={values.notes}
              onChange={(e) => set('notes', e.target.value)}
              rows={2}
              placeholder="Anything worth remembering."
              className="rounded-[10px] border-border bg-background text-foreground"
            />
            {errors.notes ? <p className="text-sm text-destructive">{errors.notes}</p> : null}
          </div>
          <TimeField
            id="task-time"
            label="Time (optional)"
            value={values.timeOfDay}
            onChange={(timeOfDay) => set('timeOfDay', timeOfDay)}
            error={errors.timeOfDay}
          />
          <DaysField
            value={values.daysOfWeek}
            onChange={(daysOfWeek) => set('daysOfWeek', daysOfWeek)}
            error={errors.daysOfWeek}
          />
          {task ? (
            <p className="text-xs text-muted-foreground">The pet can't be changed after creation.</p>
          ) : null}
        </FormShell>
      </DialogContent>
    </Dialog>
  );
}
