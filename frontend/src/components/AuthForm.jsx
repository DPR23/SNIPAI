import { useState } from 'react';
import { errorMessage } from '../lib/api';

// Shared by the login and register pages. The page passes in its fields and
// what to do when the form is sent.
export default function AuthForm({ title, fields, submitLabel, onSubmit, footer }) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, ''])));
  const [errors, setErrors] = useState({});
  const [isSending, setIsSending] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrors({});
    setIsSending(true);
    try {
      await onSubmit(values);
    } catch (error) {
      setErrors(error.response?.data?.fields ?? { form: errorMessage(error) });
      setIsSending(false);
    }
  };

  return (
    <div className="m-auto grid w-full max-w-4xl items-center gap-12 md:grid-cols-2">
      <div className="hidden md:block">
        <p className="text-4xl leading-tight font-semibold tracking-tight text-balance">
          Save the code you’ll need again. Ask AI what it does.
        </p>
        <pre className="mt-8 rounded-2xl bg-[#1e1e1e] p-5 font-mono text-sm leading-relaxed text-neutral-300" aria-hidden="true">
{`const debounce = (fn, ms) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(fn, ms, ...args);
  };
};`}
        </pre>
        <p className="mt-4 text-neutral-600">
          “Waits until the calls stop for a moment, then runs the function once.”
        </p>
      </div>

      <form onSubmit={handleSubmit} className="panel mx-auto flex w-full max-w-sm flex-col gap-5 p-6 sm:p-8" noValidate>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {errors.form && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{errors.form}</p>}
        {fields.map(({ name, label, hint, ...input }) => (
          <label key={name} className="flex flex-col gap-1.5 text-sm font-medium">
            {label}
            <input
              {...input}
              name={name}
              className="field font-normal"
              value={values[name]}
              onChange={(e) => setValues({ ...values, [name]: e.target.value })}
              aria-invalid={Boolean(errors[name])}
              required
            />
            {errors[name]
              ? <span role="alert" className="font-normal text-red-700">{errors[name]}</span>
              : hint && <span className="font-normal text-neutral-500">{hint}</span>}
          </label>
        ))}
        <button type="submit" className="btn btn-dark py-3" disabled={isSending}>
          {isSending ? 'One moment…' : submitLabel}
        </button>
        <p className="text-center text-sm text-neutral-600">{footer}</p>
      </form>
    </div>
  );
}
