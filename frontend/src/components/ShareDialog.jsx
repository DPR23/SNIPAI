import { toast } from 'sonner';
import { useShareSnippet } from '../hooks/useSnippets';
import { copyText } from '../lib/copyText';
import Dialog from './Dialog';

export default function ShareDialog({ open, onClose, snippetId, shareId }) {
  const share = useShareSnippet(snippetId);
  const link = shareId && `${window.location.origin}/s/${shareId}`;

  return (
    <Dialog open={open} onClose={onClose} title="Share this snippet">
      <p className="text-sm text-neutral-600">
        {link
          ? 'Anyone with this link can read the code and its AI notes. They can’t change anything.'
          : 'Create a link that lets anyone read the last saved version, without an account.'}
      </p>
      {link && (
        <input className="field font-mono" readOnly value={link} aria-label="Share link" onFocus={(e) => e.target.select()} />
      )}
      <div className="flex flex-wrap justify-end gap-2">
        {link ? (
          <>
            <button type="button" className="btn btn-light" disabled={share.isPending} onClick={() => share.mutate(false, { onSuccess: () => toast.success('Sharing is off') })}>
              Stop sharing
            </button>
            <button type="button" className="btn btn-dark" onClick={() => copyText(link, 'Link copied')}>Copy link</button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
            <button type="button" className="btn btn-dark" disabled={share.isPending} onClick={() => share.mutate(true)}>
              {share.isPending ? 'Creating…' : 'Create link'}
            </button>
          </>
        )}
      </div>
    </Dialog>
  );
}
