import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { petFormSchema, emptyPetForm, type PetFormValues } from './schemas';
import { ACTIVITY_OPTIONS, SEX_OPTIONS, SPECIES_OPTIONS } from './types';
import { usePet, usePetPhotoUrl } from './hooks';
import { supabase } from '@/lib/supabase';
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

interface FormErrors {
  name?: string;
  species?: string;
  breed?: string;
  birth_date?: string;
  sex?: string;
  weight_kg?: string;
  activity_level?: string;
  notes?: string;
  form?: string;
}

const inputClasses =
  'min-h-[44px] rounded-[10px] border-border bg-background text-foreground focus-visible:ring-2 focus-visible:ring-ring';

// Canonical extension per supported type, matching the pet-photos bucket
// settings and its storage policy's extension list. Deriving the extension
// from the file type avoids rejections for variants like .jfif or .heic.
const PHOTO_MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/heic': '.heic',
  'image/heif': '.heif',
  'image/avif': '.avif',
  'image/bmp': '.bmp',
  'image/tiff': '.tiff',
};

function describePhotoError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (/size|exceed|too large/i.test(message)) return 'The file is larger than 5 MB.';
  if (/type|mime|extension|restricted/i.test(message)) return 'The file format is not supported.';
  return 'Check the file is an image under 5 MB.';
}

export function PetFormPage() {
  const { petId } = useParams<{ petId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // The form writes to Supabase directly, so it must refresh every cached
  // view of pets itself: the list, this pet's profile, and photo URLs (a new
  // photo reuses the same storage path, so its old signed URL is stale too).
  function refreshPetCaches() {
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: ['pets'] }),
      queryClient.invalidateQueries({ queryKey: ['pet-photo'] }),
    ]);
  }

  // A pet created by this form stays in edit mode if the photo upload later
  // fails, so a retry updates the same pet instead of creating a duplicate.
  const [createdPetId, setCreatedPetId] = useState<string | null>(null);
  const activePetId = petId ?? createdPetId;
  const isEdit = Boolean(activePetId);

  const { data: existingPet, isPending: petLoading, isError: petError } = usePet(activePetId ?? '');

  const [values, setValues] = useState<PetFormValues>(() => emptyPetForm());
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoRemoved, setPhotoRemoved] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: existingPhotoUrl } = usePetPhotoUrl(
    photoRemoved ? null : existingPet?.photo_path ?? null
  );

  useEffect(() => {
    if (isEdit && existingPet) {
      setValues({
        name: existingPet.name,
        species: existingPet.species,
        breed: existingPet.breed,
        birth_date: existingPet.birth_date,
        sex: existingPet.sex,
        weight_kg: existingPet.weight_kg != null ? String(existingPet.weight_kg) : '',
        activity_level: existingPet.activity_level,
        notes: existingPet.notes ?? '',
      });
    }
  }, [isEdit, existingPet]);

  if (isEdit && petLoading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <div className="h-9 w-48 animate-pulse rounded-lg bg-secondary/40" />
        <div className="mt-6 space-y-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-secondary/20" />
          ))}
        </div>
      </div>
    );
  }

  if (isEdit && (petError || !existingPet)) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <h1 className="font-display text-3xl font-semibold tracking-[-0.02em] text-foreground">
          Pet not found
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This pet may have been archived or doesn't belong to your account.
        </p>
        <Link
          to="/app/pets"
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          Back to My Pets
        </Link>
      </div>
    );
  }

  function setField<K extends keyof PetFormValues>(key: K, value: PetFormValues[K]) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  }

  function handlePhotoChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    if (!PHOTO_MIME_EXTENSIONS[file.type]) {
      setErrors((prev) => ({
        ...prev,
        form: 'Photos must be a JPG, PNG, WebP, GIF, HEIC, AVIF, BMP or TIFF file.',
      }));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrors((prev) => ({ ...prev, form: 'Photos must be 5 MB or smaller.' }));
      return;
    }
    setErrors((prev) => ({ ...prev, form: undefined }));
    setPhotoFile(file);
    setPhotoRemoved(false);
    setPhotoPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  }

  function removePhoto() {
    setPhotoFile(null);
    setPhotoRemoved(true);
    setPhotoPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = petFormSchema.safeParse(values);
    if (!parsed.success) {
      const fieldErrors: FormErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FormErrors;
        if (!fieldErrors[key]) fieldErrors[key] = issue.message;
      }
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) throw new Error('You need to sign in first.');

      const payload = {
        name: parsed.data.name,
        species: parsed.data.species,
        breed: parsed.data.breed,
        birth_date: parsed.data.birth_date,
        sex: parsed.data.sex,
        weight_kg: parsed.data.weight_kg ? Number(parsed.data.weight_kg) : null,
        activity_level: parsed.data.activity_level,
        notes: parsed.data.notes || null,
      };

      let savedPetId: string;

      if (activePetId) {
        const { data, error } = await supabase
          .from('pets')
          .update(payload)
          .eq('id', activePetId)
          .select('id')
          .single();
        if (error) throw error;
        savedPetId = data.id;
      } else {
        const { data, error } = await supabase.from('pets').insert(payload).select('id').single();
        if (error) throw error;
        savedPetId = data.id;
      }

      if (photoFile && photoFile.size > 0) {
        const path = `${userData.user.id}/${savedPetId}/profile${PHOTO_MIME_EXTENSIONS[photoFile.type]}`;
        const { error: uploadError } = await supabase.storage
          .from('pet-photos')
          .upload(path, photoFile, { upsert: true, contentType: photoFile.type });
        if (uploadError) {
          console.error('photo upload failed', uploadError);
          void refreshPetCaches();
          setCreatedPetId(savedPetId);
          setSubmitting(false);
          setErrors({
            form: `${parsed.data.name} was saved, but the photo couldn't be uploaded. ${describePhotoError(uploadError)} You can try again, or add a photo later from Edit.`,
          });
          return;
        }

        const { error: photoUpdateError } = await supabase
          .from('pets')
          .update({ photo_path: path })
          .eq('id', savedPetId);
        if (photoUpdateError) throw photoUpdateError;
      } else if (photoRemoved && activePetId) {
        const { error: clearPhotoError } = await supabase
          .from('pets')
          .update({ photo_path: null })
          .eq('id', savedPetId);
        if (clearPhotoError) throw clearPhotoError;
      }

      await refreshPetCaches();
      navigate(`/app/pets/${savedPetId}`, { replace: true });
    } catch (cause) {
      console.error('pet save failed', cause);
      setErrors({
        form: "We couldn't save your pet right now. Please try again in a moment.",
      });
      setSubmitting(false);
    }
  }

  const displayPhoto = photoPreview ?? (photoRemoved ? null : existingPhotoUrl);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Link
        to={isEdit ? `/app/pets/${activePetId}` : '/app/pets'}
        className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {isEdit ? 'Back to profile' : 'Back to My Pets'}
      </Link>

      <h1 className="mt-4 font-display text-3xl font-semibold tracking-[-0.02em] text-foreground">
        {isEdit
          ? `Edit ${existingPet?.name ?? 'pet'}`
          : 'Add a pet'}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {isEdit
          ? 'Update their details whenever something changes.'
          : 'Tell us about your pet so we can tailor their care.'}
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-6" noValidate>
        <div className="flex items-center gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-secondary/30">
            {displayPhoto ? (
              <img
                src={displayPhoto}
                alt="Pet photo preview"
                className="h-full w-full object-cover"
              />
            ) : (
              <ImagePlus className="h-7 w-7 text-muted-foreground" aria-hidden="true" />
            )}
          </div>
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] rounded-full"
            >
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              Choose photo
            </Button>
            {displayPhoto ? (
              <Button
                type="button"
                variant="ghost"
                onClick={removePhoto}
                className="min-h-[36px] rounded-full text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Remove photo
              </Button>
            ) : null}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,image/avif,image/bmp,image/tiff"
              onChange={handlePhotoChange}
              className="sr-only"
              aria-label="Pet photo"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="pet-name">Name</Label>
          <Input
            id="pet-name"
            value={values.name}
            onChange={(e) => setField('name', e.target.value)}
            placeholder="e.g. Mochi"
            className={inputClasses}
            aria-invalid={Boolean(errors.name)}
          />
          {errors.name ? (
            <p className="text-sm text-destructive">{errors.name}</p>
          ) : null}
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="pet-species">Species</Label>
            <Select
              value={values.species}
              onValueChange={(value) => setField('species', value as PetFormValues['species'])}
            >
              <SelectTrigger id="pet-species" className={inputClasses}>
                <SelectValue placeholder="Pick species" />
              </SelectTrigger>
              <SelectContent>
                {SPECIES_OPTIONS.map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.species ? (
              <p className="text-sm text-destructive">{errors.species}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="pet-breed">Breed</Label>
            <Input
              id="pet-breed"
              value={values.breed}
              onChange={(e) => setField('breed', e.target.value)}
              placeholder="Optional"
              className={inputClasses}
              aria-invalid={Boolean(errors.breed)}
            />
            {errors.breed ? (
              <p className="text-sm text-destructive">{errors.breed}</p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="pet-birth">Birth date</Label>
            <Input
              id="pet-birth"
              type="date"
              value={values.birth_date}
              onChange={(e) => setField('birth_date', e.target.value)}
              max={new Date().toISOString().slice(0, 10)}
              className={inputClasses}
              aria-invalid={Boolean(errors.birth_date)}
            />
            {errors.birth_date ? (
              <p className="text-sm text-destructive">{errors.birth_date}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="pet-sex">Sex</Label>
            <Select
              value={values.sex}
              onValueChange={(value) => setField('sex', value as PetFormValues['sex'])}
            >
              <SelectTrigger id="pet-sex" className={inputClasses}>
                <SelectValue placeholder="Pick sex" />
              </SelectTrigger>
              <SelectContent>
                {SEX_OPTIONS.map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.sex ? <p className="text-sm text-destructive">{errors.sex}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="pet-weight">Weight (kg)</Label>
            <Input
              id="pet-weight"
              type="number"
              inputMode="decimal"
              step="0.1"
              min="0.1"
              max="500"
              value={values.weight_kg}
              onChange={(e) => setField('weight_kg', e.target.value)}
              placeholder="Optional"
              className={inputClasses}
              aria-invalid={Boolean(errors.weight_kg)}
            />
            {errors.weight_kg ? (
              <p className="text-sm text-destructive">{errors.weight_kg}</p>
            ) : null}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="pet-activity">Activity level</Label>
          <Select
            value={values.activity_level}
            onValueChange={(value) =>
              setField('activity_level', value as PetFormValues['activity_level'])
            }
          >
            <SelectTrigger id="pet-activity" className={inputClasses}>
              <SelectValue placeholder="Pick activity level" />
            </SelectTrigger>
            <SelectContent>
              {ACTIVITY_OPTIONS.map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.activity_level ? (
            <p className="text-sm text-destructive">{errors.activity_level}</p>
          ) : null}
        </div>

        <div className="space-y-2">
          <Label htmlFor="pet-notes">Notes</Label>
          <Textarea
            id="pet-notes"
            value={values.notes}
            onChange={(e) => setField('notes', e.target.value)}
            rows={4}
            placeholder="Allergies, favourite toys, quirks — anything worth remembering."
            className="rounded-[10px] border-border bg-background text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
          {errors.notes ? (
            <p className="text-sm text-destructive">{errors.notes}</p>
          ) : null}
        </div>

        {errors.form ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4">
            <p className="text-sm font-medium text-destructive">{errors.form}</p>
          </div>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row-reverse">
          <Button
            type="submit"
            disabled={submitting}
            className="min-h-[44px] min-w-[140px] rounded-full"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : isEdit ? (
              'Save changes'
            ) : (
              'Add pet'
            )}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => navigate(-1)}
            className="min-h-[44px] rounded-full"
          >
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
