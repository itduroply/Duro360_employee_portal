import { useEffect, useState } from 'react';
import { complaintsApi } from '../../api/complaintsApi';

// The nature-of-complaint choices come from the database. The list is read once and
// shared by every dropdown on the page; a failed read is tried again on the next use.
let cache = null;
let inflight = null;

function loadNatures() {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = complaintsApi
      .natures()
      .then((list) => {
        cache = list;
        return list;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

// { natures: [{ code, name, needsTermite }], loading, error }
export function useComplaintNatures() {
  const [natures, setNatures] = useState(cache ?? []);
  const [loading, setLoading] = useState(!cache);
  const [error, setError] = useState('');

  useEffect(() => {
    if (cache) return undefined;
    let cancelled = false;
    loadNatures()
      .then((list) => !cancelled && setNatures(list))
      .catch((err) => !cancelled && setError(err.message || 'Could not load the nature of complaint list.'))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  return { natures, loading, error };
}
