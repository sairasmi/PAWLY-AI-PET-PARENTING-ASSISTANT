import { supabase } from '@/lib/supabase';
import { DOCUMENT_MIME_EXTENSIONS } from './schemas';
import type { Vaccination, VaccinationInput } from './types';

const DOCUMENTS_BUCKET = 'pet-documents';
/** Signed document links are generated on demand and expire quickly. */
const SIGNED_URL_SECONDS = 60;

async function currentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  if (!data.user) throw new Error('You need to sign in first.');
  return data.user.id;
}

/* ------------------------------------------------------------------ */
/* Records                                                             */
/* ------------------------------------------------------------------ */

/**
 * All vaccination records visible to the signed-in owner. RLS limits rows
 * to the owner's active (non-archived) pets, so no user id filter is sent.
 */
export async function fetchVaccinations(): Promise<Vaccination[]> {
  const { data, error } = await supabase
    .from('vaccinations')
    .select('*')
    .order('date_administered', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Vaccination[];
}

export async function fetchVaccination(id: string): Promise<Vaccination | null> {
  const { data, error } = await supabase.from('vaccinations').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as Vaccination | null) ?? null;
}

export async function createVaccination(petId: string, input: VaccinationInput): Promise<Vaccination> {
  // user_id defaults to auth.uid() in the database and is enforced by RLS
  // plus the ownership trigger — the client never sends it.
  const { data, error } = await supabase
    .from('vaccinations')
    .insert({ pet_id: petId, ...input })
    .select()
    .single();
  if (error) throw error;
  return data as Vaccination;
}

export async function updateVaccination(id: string, input: VaccinationInput): Promise<Vaccination> {
  const { data, error } = await supabase
    .from('vaccinations')
    .update(input)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as Vaccination;
}

/**
 * Hard delete (vaccinations hard-delete per DECISIONS_LOG #6). The document
 * is removed first because the storage policy requires the row to exist.
 */
export async function deleteVaccination(record: Vaccination): Promise<void> {
  if (record.document_path) {
    const { error: storageError } = await supabase.storage
      .from(DOCUMENTS_BUCKET)
      .remove([record.document_path]);
    if (storageError) throw storageError;
  }
  const { error } = await supabase.from('vaccinations').delete().eq('id', record.id);
  if (error) throw error;
}

/* ------------------------------------------------------------------ */
/* Documents                                                           */
/* ------------------------------------------------------------------ */

/**
 * Storage policies require `{user_id}/{vaccination_id}/{filename}` with an
 * allowed extension. A timestamped name keeps replacements from colliding
 * with cached signed URLs of the previous file.
 */
function documentPath(userId: string, vaccinationId: string, file: File): string {
  const ext = DOCUMENT_MIME_EXTENSIONS[file.type];
  if (!ext) throw new Error('Unsupported file type.');
  return `${userId}/${vaccinationId}/document-${Date.now()}.${ext}`;
}

/** Uploads a new document and points the record at it; removes the old file. */
export async function attachDocument(record: Vaccination, file: File): Promise<Vaccination> {
  const userId = await currentUserId();
  const path = documentPath(userId, record.id, file);

  const { error: uploadError } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .upload(path, file, { contentType: file.type, upsert: false });
  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from('vaccinations')
    .update({ document_path: path })
    .eq('id', record.id)
    .select()
    .single();
  if (error) {
    // Keep storage tidy if the record could not be updated.
    await supabase.storage.from(DOCUMENTS_BUCKET).remove([path]);
    throw error;
  }

  if (record.document_path && record.document_path !== path) {
    // Best effort: the record already points at the new file.
    await supabase.storage.from(DOCUMENTS_BUCKET).remove([record.document_path]);
  }
  return data as Vaccination;
}

/** Detaches the document from the record, then deletes the stored file. */
export async function removeDocument(record: Vaccination): Promise<Vaccination> {
  const { data, error } = await supabase
    .from('vaccinations')
    .update({ document_path: null })
    .eq('id', record.id)
    .select()
    .single();
  if (error) throw error;

  if (record.document_path) {
    await supabase.storage.from(DOCUMENTS_BUCKET).remove([record.document_path]);
  }
  return data as Vaccination;
}

/** Short-lived signed URL for a private document. */
export async function getDocumentUrl(path: string, download = false): Promise<string> {
  const { data, error } = await supabase.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrl(path, SIGNED_URL_SECONDS, download ? { download: true } : undefined);
  if (error) throw error;
  return data.signedUrl;
}

export function documentFileLabel(path: string): string {
  const ext = path.slice(path.lastIndexOf('.') + 1).toUpperCase();
  return ext === 'PDF' ? 'PDF document' : `${ext} image`;
}

/** Opens a short-lived signed URL for a private document. */
export async function openDocument(path: string, download = false): Promise<void> {
  // Open the tab synchronously so pop-up blockers allow it, then point it at
  // the signed URL once it has been generated.
  const tab = download ? null : window.open('', '_blank');
  try {
    const url = await getDocumentUrl(path, download);
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.assign(url);
    }
  } catch (cause) {
    tab?.close();
    throw cause;
  }
}
