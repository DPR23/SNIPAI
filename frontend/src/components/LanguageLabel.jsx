import { findLanguage } from '../lib/languages';

export default function LanguageLabel({ id }) {
  const { name, color } = findLanguage(id);
  return (
    <span className="inline-flex items-center gap-2 text-sm text-neutral-600">
      <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
      {name}
    </span>
  );
}
