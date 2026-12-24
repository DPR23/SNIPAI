import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Code2, Plus, Search, SearchX, Sparkles, Star, WifiOff } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import Message from '../components/Message';
import SnippetCard from '../components/SnippetCard';
import { useDebounce } from '../hooks/useDebounce';
import { useSnippetList, useToggleFavorite } from '../hooks/useSnippets';
import { errorMessage } from '../lib/api';
import { LANGUAGES } from '../lib/languages';

const GRID = 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3';

export default function Dashboard() {
  // The filters live in the address bar, so Back, refresh and bookmarks work.
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(params);
  const isSmart = filters.mode === 'smart';

  const [search, setSearch] = useState(filters.q ?? '');
  // Smart searches use the AI allowance, so wait a little longer for those.
  const settledSearch = useDebounce(search, isSmart ? 700 : 300);

  const setFilter = (name, value) => {
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(name, value);
      else next.delete(name);
      // A new filter means a new list, so start from its first page.
      if (name !== 'page') next.delete('page');
      return next;
    }, { replace: name !== 'page' });
  };

  useEffect(() => {
    if (settledSearch.trim() !== (params.get('q') ?? '')) setFilter('q', settledSearch.trim());
    // Only typing should trigger this, not every change of address.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settledSearch]);

  const { data, error, isPending, isError, isPlaceholderData, refetch } = useSnippetList(filters);
  const toggleFavorite = useToggleFavorite();
  const hasFilters = Boolean(filters.q || filters.language || filters.favorite);

  const clearFilters = () => {
    setSearch('');
    setParams({});
  };

  return (
    <>
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Snippets</h1>
        {data && <p className="text-sm text-neutral-500">{data.total} {data.total === 1 ? 'snippet' : 'snippets'}</p>}
      </div>

      <div className="mb-8 flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-neutral-400" aria-hidden="true" />
          <input
            type="search"
            className="field pl-11"
            aria-label="Search your snippets"
            placeholder={isSmart ? 'Describe it, e.g. “code that sorts dates”' : 'Search titles, tags and code'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={`btn ${isSmart ? 'btn-dark' : 'btn-light'}`}
            aria-pressed={isSmart}
            title="Search by meaning instead of exact words"
            onClick={() => setFilter('mode', isSmart ? '' : 'smart')}
          >
            <Sparkles className="size-4" aria-hidden="true" /> Smart search
          </button>
          <button
            type="button"
            className={`btn ${filters.favorite ? 'btn-dark' : 'btn-light'}`}
            aria-pressed={Boolean(filters.favorite)}
            onClick={() => setFilter('favorite', filters.favorite ? '' : 'true')}
          >
            <Star className="size-4" aria-hidden="true" /> Favourites
          </button>
          <select
            className="btn btn-light"
            aria-label="Language"
            value={filters.language ?? ''}
            onChange={(e) => setFilter('language', e.target.value)}
          >
            <option value="">All languages</option>
            {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </div>
      </div>

      {data?.notice && <p role="status" className="mb-6 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{data.notice}</p>}

      {isPending && (
        <div className={GRID} role="status" aria-label="Loading your snippets">
          {[1, 2, 3].map((n) => <div key={n} className="h-64 animate-pulse rounded-2xl bg-neutral-200/70" />)}
        </div>
      )}

      {isError && !data && (
        <Message icon={WifiOff} title="Your snippets didn’t load" action={<button type="button" className="btn btn-dark" onClick={() => refetch()}>Try again</button>}>
          {errorMessage(error)}
        </Message>
      )}

      {data?.items.length === 0 && (hasFilters ? (
        <Message icon={SearchX} title="Nothing matches" action={<button type="button" className="btn btn-light" onClick={clearFilters}>Clear filters</button>}>
          Try other words, or remove a filter.
        </Message>
      ) : (
        <Message icon={Code2} title="Save your first snippet" action={<Link to="/new" className="btn btn-dark"><Plus className="size-4" aria-hidden="true" /> New snippet</Link>}>
          Keep a piece of code you’re likely to need again, and let AI write the notes.
        </Message>
      ))}

      {data?.items.length > 0 && (
        <div className={`${GRID} transition-opacity ${isPlaceholderData ? 'opacity-50' : ''}`}>
          {data.items.map((snippet) => (
            <SnippetCard key={snippet._id} snippet={snippet} onToggleFavorite={toggleFavorite.mutate} />
          ))}
        </div>
      )}

      {data?.totalPages > 1 && (
        <nav className="mt-10 flex items-center justify-center gap-4" aria-label="Pages">
          <button type="button" className="icon-btn" aria-label="Previous page" disabled={data.page <= 1} onClick={() => setFilter('page', String(data.page - 1))}>
            <ChevronLeft className="size-5" />
          </button>
          <span className="text-sm text-neutral-600 tabular-nums">Page {data.page} of {data.totalPages}</span>
          <button type="button" className="icon-btn" aria-label="Next page" disabled={data.page >= data.totalPages} onClick={() => setFilter('page', String(data.page + 1))}>
            <ChevronRight className="size-5" />
          </button>
        </nav>
      )}
    </>
  );
}
