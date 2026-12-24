import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

// react-markdown ignores raw HTML, so an AI answer can't inject scripts.
export default function Markdown({ children }) {
  return (
    <div className="prose prose-sm prose-neutral max-w-none break-words prose-headings:font-semibold prose-code:before:content-none prose-code:after:content-none prose-pre:bg-[#1e1e1e]">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  );
}
