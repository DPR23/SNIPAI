// The centred text used for empty lists, errors and missing pages.
export default function Message({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-center">
      {Icon && <Icon className="mb-2 size-8 text-neutral-400" strokeWidth={1.5} aria-hidden="true" />}
      <h2 className="text-xl font-semibold">{title}</h2>
      {children && <p className="max-w-sm text-neutral-600">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
