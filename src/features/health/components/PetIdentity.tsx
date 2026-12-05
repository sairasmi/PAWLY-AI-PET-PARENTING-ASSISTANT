import { Cat, Dog, PawPrint } from 'lucide-react';
import { usePetPhotoUrl } from '@/features/pets/hooks';
import type { Pet } from '@/features/pets/types';
import { speciesBreed } from '../petLabels';
import { cn } from '@/lib/utils';

export function HealthPetPhoto({ pet, className }: { pet: Pet; className?: string }) {
  const { data: photoUrl } = usePetPhotoUrl(pet.photo_path);
  const Icon = pet.species === 'cat' ? Cat : pet.species === 'dog' ? Dog : PawPrint;
  return (
    <div
      className={cn(
        'flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-secondary/25',
        className,
      )}
    >
      {photoUrl ? (
        <img src={photoUrl} alt={`Photo of ${pet.name}`} className="h-full w-full object-cover" />
      ) : (
        <Icon className="h-1/2 w-1/2 text-muted-foreground" aria-hidden="true" />
      )}
    </div>
  );
}

/** Compact pet header used on every health screen. */
export function PetIdentity({ pet, size = 'md' }: { pet: Pet; size?: 'md' | 'lg' }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <HealthPetPhoto pet={pet} className={size === 'lg' ? 'h-16 w-16 rounded-2xl' : undefined} />
      <div className="min-w-0">
        <p
          className={cn(
            'truncate font-display font-semibold tracking-[-0.02em] text-foreground',
            size === 'lg' ? 'text-2xl' : 'text-base',
          )}
        >
          {pet.name}
        </p>
        <p className="truncate text-sm text-muted-foreground">{speciesBreed(pet)}</p>
      </div>
    </div>
  );
}
