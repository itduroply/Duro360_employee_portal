import { useCallback, useEffect, useState } from 'react';
import { visitingCardApi } from '../../api/visitingCardApi';

// What the signed-in person may do in Visiting Card:
// { isAdmin, isSuperAdmin, managerPending, hasManagerHistory, adminPending }.
// `refresh` reads it again, for example after a decision changes a count.
export default function useVisitingCardAccess() {
  const [access, setAccess] = useState(null);

  const refresh = useCallback(async () => {
    try {
      setAccess(await visitingCardApi.access());
    } catch {
      // Before the migration is applied the function does not exist: show the filing pages only.
      setAccess({ isAdmin: false, isSuperAdmin: false, managerPending: 0, hasManagerHistory: false, adminPending: 0 });
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { access, refresh };
}
