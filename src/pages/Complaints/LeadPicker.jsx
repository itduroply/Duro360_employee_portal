import { useEffect, useRef, useState } from 'react';
import { HINT_ERROR, INPUT, INPUT_OK, LABEL } from '../../components/common/formStyles.js';
import { complaintsApi } from '../../api/complaintsApi';

const SEARCH_DELAY_MS = 300;

// Lead Number: type to search the lead codes in the IT project's lead report, then
// pick one. Only a picked lead is kept; text that was typed but not picked goes back
// to the picked lead when the field loses focus. Used by End-Customer complaints and,
// with `search` set to warrantyApi.searchLeads, by certificate approval.
const searchComplaintLeads = (query) => complaintsApi.searchLeads(query);

export default function LeadPicker({ id, label, value, onSelect, disabled = false, search = searchComplaintLeads }) {
  const [query, setQuery] = useState(value || '');
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState([]);
  const [state, setState] = useState({ loading: false, error: '' });
  const [active, setActive] = useState(-1);
  const boxRef = useRef(null);

  // Follow the saved value (edit mode, or the form being reset).
  useEffect(() => {
    setQuery(value || '');
  }, [value]);

  // Search while the list is open, a short moment after typing stops.
  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setState({ loading: true, error: '' });
    const timer = setTimeout(() => {
      search(query.trim())
        .then((rows) => {
          if (cancelled) return;
          setOptions(rows);
          setActive(rows.length ? 0 : -1);
          setState({ loading: false, error: '' });
        })
        .catch((err) => {
          if (cancelled) return;
          setOptions([]);
          setState({ loading: false, error: err.message || 'Could not load leads.' });
        });
    }, SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, open, search]);

  // Close the list on a click outside it.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) close();
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  });

  function close() {
    setOpen(false);
    setQuery(value || '');
  }

  function pick(lead) {
    onSelect(lead);
    setQuery(lead?.lead_code || '');
    setOpen(false);
  }

  function onKeyDown(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) setOpen(true);
      else setActive((i) => Math.min(i + 1, options.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      if (open && options[active]) {
        e.preventDefault();
        pick(options[active]);
      }
    } else if (e.key === 'Escape') {
      close();
    }
  }

  const listId = `${id}-list`;

  return (
    <div className="mb-4" ref={boxRef}>
      <label htmlFor={id} className={LABEL}>{label}</label>
      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          className={`${INPUT} ${INPUT_OK} ${value && !disabled ? 'pr-9' : ''}`}
          placeholder="Search the lead number"
          value={query}
          maxLength={50}
          disabled={disabled}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
        {value && !disabled && (
          <button
            type="button"
            aria-label="Clear lead number"
            className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-400 hover:text-gray-600"
            onClick={() => pick(null)}
          >
            ×
          </button>
        )}
        {open && !disabled && (
          <ul
            id={listId}
            role="listbox"
            className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-gray-200 bg-white py-1 text-sm shadow-theme-lg"
          >
            {state.loading && <li className="px-3 py-2 text-gray-500">Searching…</li>}
            {!state.loading && state.error && <li className="px-3 py-2 text-error-500">{state.error}</li>}
            {!state.loading && !state.error && options.length === 0 && (
              <li className="px-3 py-2 text-gray-500">No lead found.</li>
            )}
            {!state.loading && !state.error && options.map((o, i) => (
              <li
                key={o.lead_code}
                role="option"
                aria-selected={o.lead_code === value}
                className={`cursor-pointer px-3 py-2 ${i === active ? 'bg-brand-50' : ''}`}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(o);
                }}
              >
                <p className="font-semibold text-gray-800">{o.lead_code}</p>
                <p className="truncate text-theme-xs text-gray-500">
                  {[o.linked_architect, o.project_name, o.city].filter(Boolean).join(' · ') || '—'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
      {state.error && !open && <p className={HINT_ERROR}>{state.error}</p>}
    </div>
  );
}
