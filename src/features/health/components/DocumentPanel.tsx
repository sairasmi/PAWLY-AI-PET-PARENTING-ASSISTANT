import { useRef, useState } from 'react';
import { Download, Eye, FileText, Loader2, RefreshCw, Trash2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useAttachDocument, useRemoveDocument } from '../hooks';
import { DOCUMENT_ACCEPT, validateDocument } from '../schemas';
import { documentFileLabel, openDocument } from '../service';
import type { Vaccination } from '../types';

/** Shows, replaces and removes the document attached to a saved record. */
export function DocumentPanel({ record }: { record: Vaccination }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const attach = useAttachDocument();
  const remove = useRemoveDocument();
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [opening, setOpening] = useState(false);
  const busy = attach.isPending || remove.isPending;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    const invalid = validateDocument(file);
    if (invalid) {
      setMessage({ tone: 'error', text: invalid });
      return;
    }
    setMessage(null);
    try {
      await attach.mutateAsync({ record, file });
      setMessage({ tone: 'success', text: record.document_path ? 'Document replaced.' : 'Document uploaded.' });
    } catch (cause) {
      console.error('document upload failed', cause);
      setMessage({
        tone: 'error',
        text: 'The document couldn’t be uploaded. Your vaccination record is unchanged — please try again.',
      });
    }
  }

  async function handleOpen(download: boolean) {
    if (!record.document_path) return;
    setOpening(true);
    setMessage(null);
    try {
      await openDocument(record.document_path, download);
    } catch (cause) {
      console.error('document link failed', cause);
      setMessage({ tone: 'error', text: 'We couldn’t open the document. Please try again.' });
    } finally {
      setOpening(false);
    }
  }

  async function handleRemove() {
    setMessage(null);
    try {
      await remove.mutateAsync(record);
      setMessage({ tone: 'success', text: 'Document removed.' });
    } catch (cause) {
      console.error('document removal failed', cause);
      setMessage({ tone: 'error', text: 'The document couldn’t be removed. Please try again.' });
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary/20">
          <FileText className="h-5 w-5 text-primary" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-foreground">Supporting document</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {record.document_path
              ? `${documentFileLabel(record.document_path)} · stored privately`
              : 'No certificate or vet record attached yet.'}
          </p>
        </div>
      </div>

      {busy ? (
        <p role="status" className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          {attach.isPending ? 'Uploading document…' : 'Removing document…'}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        {record.document_path ? (
          <>
            <Button type="button" variant="outline" size="sm" disabled={busy || opening} onClick={() => handleOpen(false)}>
              <Eye className="mr-1.5 h-4 w-4" aria-hidden="true" />
              View
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={busy || opening} onClick={() => handleOpen(true)}>
              <Download className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Download
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
              <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Replace
            </Button>
            <ConfirmDialog
              trigger={
                <Button type="button" variant="ghost" size="sm" disabled={busy} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
                  <Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Remove
                </Button>
              }
              title="Remove this document?"
              description="The file will be permanently deleted from storage. The vaccination record itself stays."
              confirmLabel="Remove document"
              onConfirm={handleRemove}
            />
          </>
        ) : (
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => inputRef.current?.click()}>
            <Upload className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Upload document
          </Button>
        )}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">PDF, JPG, PNG, WebP or GIF · up to 5 MB</p>

      <input
        ref={inputRef}
        type="file"
        accept={DOCUMENT_ACCEPT}
        className="sr-only"
        aria-label="Choose a vaccination document"
        tabIndex={-1}
        onChange={(event) => {
          void handleFile(event.target.files?.[0]);
          event.target.value = '';
        }}
      />

      {message ? (
        <p
          role={message.tone === 'error' ? 'alert' : 'status'}
          className={message.tone === 'error' ? 'mt-3 text-sm text-destructive' : 'mt-3 text-sm text-success'}
        >
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
