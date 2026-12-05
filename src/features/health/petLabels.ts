import { SPECIES_LABELS, type Pet } from '@/features/pets/types';

export function speciesBreed(pet: Pet): string {
  return `${SPECIES_LABELS[pet.species]}${pet.breed ? ` · ${pet.breed}` : ''}`;
}
