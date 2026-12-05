import type { Pet } from '@/features/pets/types';
import { cn } from '@/lib/utils';
import { HealthPetPhoto } from './PetIdentity';

/** Horizontal pet chooser shared by the health overview and history pages. */
export function PetSwitcher({
  pets,
  selectedId,
  onSelect,
}: {
  pets: Pet[];
  selectedId: string;
  onSelect: (petId: string) => void;
}) {
  if (pets.length < 2) return null;
  return (
    <div role="tablist" aria-label="Choose a pet" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {pets.map((pet) => {
        const active = pet.id === selectedId;
        return (
          <button
            key={pet.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(pet.id)}
            className={cn(
              'flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border py-1 pl-1 pr-4 text-sm font-medium transition-colors',
              active
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-foreground/80 hover:border-primary/40 hover:text-foreground',
            )}
          >
            <HealthPetPhoto pet={pet} className="h-8 w-8 rounded-full" />
            {pet.name}
          </button>
        );
      })}
    </div>
  );
}
