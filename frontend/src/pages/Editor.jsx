import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Copy, Share2, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../auth/AuthContext';
import AiPanel from '../components/AiPanel';
import CodeEditor from '../components/CodeEditor';
import Dialog from '../components/Dialog';
import Message from '../components/Message';
import ShareDialog from '../components/ShareDialog';
import { useAiStream } from '../hooks/useAiStream';
import { useDeleteSnippet, useSaveSnippet, useSnippet } from '../hooks/useSnippets';
import { errorMessage } from '../lib/api';
import { copyText } from '../lib/copyText';
import { clearDraft, loadDraft, storeDraft } from '../lib/drafts';
import { LANGUAGES } from '../lib/languages';

// Loads the snippet, then hands it to the form. The key gives every snippet a
// fresh form, so nothing typed in one can leak into another.
export default function Editor() {
  const { id } = useParams();
  const { data, error, isPending, refetch } = useSnippet(id);

  if (id && isPending) {
    return <div className="flex-1 animate-pulse rounded-2xl bg-neutral-200/70" role="status" aria-label="Loading the snippet" />;
  }
  if (id && !data) {
    const isMissing = [400, 404].includes(error.response?.status);
    return (
      <Message
        title={isMissing ? 'This snippet doesn’t exist' : 'The snippet didn’t load'}
        action={isMissing
          ? <Link to="/" className="btn btn-dark">Go to your snippets</Link>
          : <button type="button" className="btn btn-dark" onClick={() => refetch()}>Try again</button>}
      >
        {isMissing ? 'It may have been deleted.' : errorMessage(error)}
      </Message>
    );
  }
  return <EditorForm key={id ?? 'new'} snippet={data} />;
}

const toForm = (snippet) => ({
  title: snippet?.title ?? '',
  language: snippet?.language ?? 'javascript',
  code: snippet?.code ?? '',
  tags: snippet?.tags.join(', ') ?? '',
  aiExplanation: snippet?.aiExplanation ?? '',
  // The code the AI notes were written about, to notice when they go stale.
  explainedCode: snippet?.code ?? '',
});

const isSame = (a, b) => Object.keys(a).every((key) => key === 'explainedCode' || a[key] === b[key]);

function EditorForm({ snippet }) {
  const id = snippet?._id;
  const navigate = useNavigate();
  const { user } = useAuth();
  const saved = toForm(snippet);

  const [form, setForm] = useState(() => loadDraft(user.id, id) ?? saved);
  const [dialog, setDialog] = useState(null);
  const stream = useAiStream();
  const save = useSaveSnippet(id);
  const remove = useDeleteSnippet(id);

  const update = (changes) => setForm((current) => ({ ...current, ...changes }));
  const isDirty = !isSame(form, saved);
  const isStale = Boolean(form.aiExplanation) && form.code !== form.explainedCode;
  // A new snippet has just been saved, and its own page is about to open.
  const isCreated = !id && save.isSuccess;
  const canSave = Boolean(form.title.trim() && form.code.trim()) && isDirty && !save.isPending;

  const discard = () => {
    clearDraft(user.id, id);
    setForm(saved);
  };

  // Tell the user once if this page opened with edits from an earlier visit.
  useEffect(() => {
    if (isDirty) toast.info('Your unsaved edits are back.', { id: 'draft' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isDirty || isCreated) {
      clearDraft(user.id, id);
      return undefined;
    }
    const timer = setTimeout(() => storeDraft(user.id, id, form), 400);
    return () => clearTimeout(timer);
  }, [form, isDirty, isCreated, user.id, id]);

  const handleSave = () => {
    if (!canSave) {
      if (isDirty && !save.isPending) toast.error('Add a title and some code first.');
      return;
    }
    const values = {
      title: form.title,
      language: form.language,
      code: form.code,
      tags: form.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
      aiExplanation: isStale ? '' : form.aiExplanation,
    };
    save.mutate(values, {
      onSuccess: (result) => {
        toast.success('Saved');
        clearDraft(user.id, id);
        if (id) setForm(toForm(result));
        else navigate(`/edit/${result._id}`, { replace: true });
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  };

  // Ctrl+S or Cmd+S saves. The listener is added once, and the ref lets it reach
  // the newest version of handleSave.
  const saveRef = useRef(handleSave);
  useEffect(() => { saveRef.current = handleSave; });
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleAsk = async (action) => {
    const { code, language } = form;
    const text = await stream.ask({ action, code, language });
    if (text) update({ aiExplanation: text, explainedCode: code });
  };

  const handleDelete = () => {
    remove.mutate(undefined, {
      onSuccess: () => {
        clearDraft(user.id, id);
        toast.success('Snippet deleted');
        navigate('/');
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  };

  return (
    <div className="flex flex-1 flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <Link to="/" className="icon-btn -ml-2" aria-label="Back to snippets"><ArrowLeft className="size-5" /></Link>
        <input
          className="min-w-0 flex-1 basis-60 rounded-lg bg-transparent px-2 py-1 text-2xl font-semibold tracking-tight placeholder:text-neutral-400 sm:text-3xl"
          aria-label="Title"
          placeholder="Name this snippet"
          maxLength={120}
          autoFocus={!id}
          value={form.title}
          onChange={(e) => update({ title: e.target.value })}
        />
        <div className="ml-auto flex items-center gap-1">
          {isDirty && <button type="button" className="btn text-neutral-600 hover:text-ink" onClick={discard}>{id ? 'Discard edits' : 'Clear'}</button>}
          <button type="button" className="icon-btn" aria-label="Copy code" title="Copy code" disabled={!form.code} onClick={() => copyText(form.code, 'Code copied')}>
            <Copy className="size-5" />
          </button>
          {id && (
            <>
              <button type="button" className="icon-btn" aria-label="Share" title="Share" onClick={() => setDialog('share')}><Share2 className="size-5" /></button>
              <button type="button" className="icon-btn" aria-label="Delete" title="Delete" onClick={() => setDialog('delete')}><Trash2 className="size-5" /></button>
            </>
          )}
          <button type="button" className="btn btn-dark ml-2" disabled={!canSave} onClick={handleSave}>
            {save.isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <select className="field sm:w-48" aria-label="Language" value={form.language} onChange={(e) => update({ language: e.target.value })}>
          {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
        <input className="field" aria-label="Tags" placeholder="Tags, separated by commas" value={form.tags} onChange={(e) => update({ tags: e.target.value })} />
      </div>

      <div className="grid flex-1 gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[minmax(0,1fr)]">
        <div className="h-[60vh] overflow-hidden rounded-2xl bg-[#1e1e1e] lg:h-auto lg:min-h-[32rem]">
          <CodeEditor value={form.code} language={form.language} onChange={(code) => update({ code })} />
        </div>
        <AiPanel stream={stream} notes={form.aiExplanation} isStale={isStale} canAsk={Boolean(form.code.trim())} onAsk={handleAsk} />
      </div>

      {id && (
        <>
          <ShareDialog open={dialog === 'share'} onClose={() => setDialog(null)} snippetId={id} shareId={snippet.shareId} />
          <Dialog open={dialog === 'delete'} onClose={() => setDialog(null)} title="Delete this snippet?">
            <p className="text-sm text-neutral-600">“{snippet.title}” and its notes will be gone for good.</p>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn btn-light" onClick={() => setDialog(null)}>Keep it</button>
              <button type="button" className="btn bg-red-700 text-white hover:bg-red-800" disabled={remove.isPending} onClick={handleDelete}>
                {remove.isPending ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </Dialog>
        </>
      )}
    </div>
  );
}
