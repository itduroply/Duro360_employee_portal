import { LABEL, INPUT, INPUT_OK, INPUT_ERROR, HINT_ERROR } from './formStyles.js';

// `trailing` is an optional element pinned to the right edge (e.g. a show/hide button).
export default function TextInput({ label, id, error, hint, icon, trailing, variant = 'boxed', className = '', ...props }) {
  const fieldClasses =
    variant === 'underline'
      ? `w-full border-0 border-b bg-transparent px-0.5 pb-2 text-sm text-gray-800 transition-colors duration-150 focus:outline-none focus:ring-0 ${
          icon ? 'pl-7' : ''
        } ${error ? 'border-error-300' : 'border-gray-300 focus:border-brand-500'}`
      : `${INPUT} ${icon ? 'pl-11' : ''} ${error ? INPUT_ERROR : INPUT_OK}`;

  return (
    <div className="mb-4">
      {label && (
        <label htmlFor={id} className={LABEL}>
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <span
            className={`pointer-events-none absolute inset-y-0 left-0 flex items-center text-gray-500 ${
              variant === 'underline' ? '' : 'pl-4'
            }`}
          >
            {icon}
          </span>
        )}
        <input id={id} className={`${fieldClasses} ${trailing ? 'pr-12' : ''} ${className}`} {...props} />
        {trailing && <span className="absolute inset-y-0 right-0 flex items-center pr-3">{trailing}</span>}
      </div>
      {error ? <p className={HINT_ERROR}>{error}</p> : hint && <p className="mt-1.5 text-theme-xs text-gray-500">{hint}</p>}
    </div>
  );
}
