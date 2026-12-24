import { useMutation, useQuery } from '@tanstack/react-query';
import { Copy } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { useAuth } from '../auth/AuthContext';
import CodeEditor from '../components/CodeEditor';
import LanguageLabel from '../components/LanguageLabel';
import Markdown from '../components/Markdown';
import Message from '../components/Message';
import { api, errorMessage } from '../lib/api';
import { copyText } from '../lib/copyText';

export default function SharedSnippet() {
  const { shareId } = useParams();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const { data, error, isPending } = useQuery({
    queryKey: ['shared', shareId],
    queryFn: async () => (await api.get(`/shared/${shareId}`)).data,
  });

  const saveCopy = useMutation({
    mutationFn: async () => {
      const { title, language, code, tags, aiExplanation } = data;
      return (await api.post('/snippets', { title, language, code, tags, aiExplanation })).data;
    },
    onSuccess: (copy) => {
      toast.success('Saved to your snippets');
      navigate(`/edit/${copy._id}`);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (isPending) return <div className="flex-1 animate-pulse rounded-2xl bg-neutral-200/70" role="status" aria-label="Loading the snippet" />;
  if (error) return <Message title="Nothing to see here">{errorMessage(error)}</Message>;

  return (
    <article className="flex flex-1 flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight break-words">{data.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-600">
            <LanguageLabel id={data.language} />
            <span>Shared by {data.author}</span>
            {data.tags.map((tag) => <span key={tag} className="text-neutral-500">#{tag}</span>)}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-light" onClick={() => copyText(data.code, 'Code copied')}>
            <Copy className="size-4" aria-hidden="true" /> Copy code
          </button>
          {user ? (
            <button type="button" className="btn btn-dark" disabled={saveCopy.isPending} onClick={() => saveCopy.mutate()}>
              {saveCopy.isPending ? 'Saving…' : 'Save a copy'}
            </button>
          ) : (
            <Link to="/login" state={{ from: location }} className="btn btn-dark">Sign in to save</Link>
          )}
        </div>
      </header>
      <div className="h-[60vh] overflow-hidden rounded-2xl bg-[#1e1e1e]">
        <CodeEditor value={data.code} language={data.language} readOnly />
      </div>
      {data.aiExplanation && (
        <section className="panel p-6" aria-label="AI notes">
          <Markdown>{data.aiExplanation}</Markdown>
        </section>
      )}
    </article>
  );
}
