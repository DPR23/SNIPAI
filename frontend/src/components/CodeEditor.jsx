import MonacoEditor from '@monaco-editor/react';

// Monaco is the editor inside VS Code. Its files come from a CDN
// the first time a page needs it, so they don't slow down the rest of the app.
export default function CodeEditor({ value, language, onChange, readOnly = false }) {
  return (
    <MonacoEditor
      height="100%"
      theme="vs-dark"
      language={language}
      value={value}
      onChange={(next) => onChange?.(next ?? '')}
      loading={<span className="text-sm text-neutral-400">Loading the editor…</span>}
      options={{
        readOnly,
        minimap: { enabled: false },
        fontSize: 14,
        padding: { top: 16, bottom: 16 },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        wordWrap: 'on',
        // Let the page scroll once the code itself has reached its end.
        scrollbar: { alwaysConsumeMouseWheel: false },
      }}
    />
  );
}
