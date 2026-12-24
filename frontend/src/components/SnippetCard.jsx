import { Link2, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { timeAgo } from '../lib/timeAgo';
import LanguageLabel from './LanguageLabel';

export default function SnippetCard({ snippet, onToggleFavorite }) {
  const { _id, title, language, tags, isFavorite, isShared, updatedAt, preview } = snippet;

  return (
    <article className="panel group relative flex flex-col overflow-hidden transition-colors focus-within:border-neutral-400 hover:border-neutral-400">
      <pre className="h-[130px] overflow-hidden bg-[#1e1e1e] p-4 font-mono text-xs leading-relaxed text-neutral-300" aria-hidden="true">
        {preview}
      </pre>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="min-w-0 pt-2 leading-snug font-semibold break-words">
            {/* The ::after layer makes the whole card clickable with a single link. */}
            <Link to={`/edit/${_id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
              {title}
            </Link>
          </h2>
          <button
            type="button"
            className="icon-btn relative -mr-1"
            aria-pressed={isFavorite}
            aria-label={isFavorite ? `Remove ${title} from favourites` : `Add ${title} to favourites`}
            onClick={() => onToggleFavorite({ id: _id, isFavorite: !isFavorite })}
          >
            <Star className={`size-5 ${isFavorite ? 'fill-amber-400 text-amber-500' : ''}`} />
          </button>
        </div>
        {tags.length > 0 && (
          <ul className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-neutral-500">
            {tags.map((tag) => <li key={tag} className="break-all">#{tag}</li>)}
          </ul>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 pt-1 text-sm text-neutral-500">
          <LanguageLabel id={language} />
          <span className="flex items-center gap-2">
            {isShared && <Link2 className="size-4" role="img" aria-label="Shared" />}
            {timeAgo(updatedAt)}
          </span>
        </div>
      </div>
    </article>
  );
}
