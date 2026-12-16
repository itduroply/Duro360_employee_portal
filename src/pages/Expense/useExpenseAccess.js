import { useCallback, useEffect, useState } from 'react';
import { expenseApi } from '../../api/expenseApi.js';

// Expense roles that open the review pages (Review Desk).
export const REVIEW_ROLES = ['HR', 'HR_HEAD', 'ACCOUNTS', 'ACCOUNTS_L1', 'ACCOUNTS_L2', 'FINANCE', 'FINANCE_HOD', 'AGM', 'MD', 'MD_DELEGATE'];

// What the signed-in person is in Expense: { roles, isAdmin, hasReports, reviewer, policyAdmin }.
// null while loading. Before the migration runs, or without an employee code, everything is false.
export default function useExpenseAccess() {
  const [access, setAccess] = useState(null);

  const refresh = useCallback(async () => {
    try {
      expenseApi.ensurePolicy();
      const p = await expenseApi.getProfile();
      setAccess({
        roles: p.roles,
        isAdmin: p.isAdmin,
        hasReports: p.hasReports,
        reviewer: p.isAdmin || p.roles.some((r) => REVIEW_ROLES.includes(r)),
        policyAdmin: p.policyAdmin || p.roles.includes('HR') || p.roles.includes('HR_HEAD'),
      });
    } catch {
      setAccess({ roles: [], isAdmin: false, hasReports: false, reviewer: false, policyAdmin: false });
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { access, refresh };
}
