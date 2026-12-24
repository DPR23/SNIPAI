import { Bug, Sparkles, Square } from 'lucide-react';
import Markdown from './Markdown';

const ACTIONS = [
  { id: 'explain', label: 'Explain', icon: Sparkles },
  { id: 'review', label: 'Find bugs', icon: Bug },
];

export default function AiPanel({ stream, notes, isStale, canAsk, onAsk }) {
  const { runningAction, answer, error, stop } = stream;
  const text = runningAction ? answer : notes;

  return (
    <section className="panel flex min-h-80 flex-col overflow-hidden" aria-label="AI notes">
      <div className="flex flex-wrap items-center gap-2 border-b border-neutral-200 p-4">
        {runningAction ? (
          <button type="button" className="btn btn-light" onClick={stop}>
            <Square className="size-3.5 fill-current" aria-hidden="true" /> Stop
          </button>
        ) : (
          ACTIONS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className="btn btn-light" disabled={!canAsk} onClick={() => onAsk(id)}>
              <Icon className="size-4" aria-hidden="true" /> {label}
            </button>
          ))
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-5" aria-live="polite" aria-busy={Boolean(runningAction)}>
        {error && <p role="alert" className="mb-4 text-sm text-red-700">{error}</p>}
        {isStale && !runningAction && (
          <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            You changed the code after this was written, so it won’t be saved. Ask again for fresh notes.
          </p>
        )}
        {text && <Markdown>{text}</Markdown>}
        {runningAction && !text && <p className="animate-pulse text-sm text-neutral-500">Reading your code. This usually takes a few seconds…</p>}
        {!runningAction && !text && !error && (
          <p className="text-sm text-neutral-500">
            Ask what this code does, or have it checked for bugs. The answer is saved with your snippet.
          </p>
        )}
      </div>
    </section>
  );
}
