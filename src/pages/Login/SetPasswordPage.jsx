import { useState } from 'react';
import TextInput from '../../components/common/TextInput.jsx';
import Button from '../../components/common/Button.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { LockIcon } from './components/icons.jsx';

// Shown by ProtectedRoute instead of any page while the person still has the
// common first password (Duro@123). The rules are checked again on the server
// (functions/employee-change-password).
function problem(password, repeat) {
  if (password.length < 8) return 'Use at least 8 characters.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Use at least one letter and one number.';
  if (password.toLowerCase() === 'duro@123') return 'Choose a password other than the common one.';
  if (password !== repeat) return 'The two passwords do not match.';
  return '';
}

export default function SetPasswordPage() {
  const { user, changePassword, logout } = useAuth();
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const why = problem(password, repeat);
    if (why) {
      setError(why);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await changePassword(password);
    } catch (err) {
      setError(err.message || 'Could not change the password. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#FAF0DC] px-5 py-10 font-grotesk">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl shadow-[#b9a989]/30 ring-1 ring-[#EBDDBC]">
        <div className="flex h-1.5">
          <span className="flex-1 bg-[#ED1C24]" />
          <span className="flex-1 bg-[#FFCC00]" />
          <span className="flex-1 bg-[#D4E7C8]" />
          <span className="flex-1 bg-[#D0EBFA]" />
        </div>
        <form onSubmit={submit} noValidate className="px-7 py-8 sm:px-10">
          <h2 className="text-xl font-semibold text-gray-800">Set your password</h2>
          <p className="mb-6 mt-1 text-sm text-[#8F7D5A]">
            {user?.name ? `${user.name}, you` : 'You'} logged in with the common password. Set your own password to continue.
            Use at least 8 characters, with a letter and a number.
          </p>
          <TextInput
            id="new-password"
            label="New password"
            type="password"
            variant="boxed"
            autoComplete="new-password"
            icon={<LockIcon />}
            value={password}
            onChange={(e) => { setPassword(e.target.value); setError(''); }}
            autoFocus
            required
          />
          <TextInput
            id="repeat-password"
            label="New password again"
            type="password"
            variant="boxed"
            autoComplete="new-password"
            icon={<LockIcon />}
            value={repeat}
            onChange={(e) => { setRepeat(e.target.value); setError(''); }}
            required
          />
          {error && (
            <div className="mb-4 rounded-xl border border-error-500 bg-error-50 p-4 text-sm text-gray-700" role="alert">
              {error}
            </div>
          )}
          <Button type="submit" isLoading={busy} className="mt-2 h-12 w-full !rounded-none !bg-duro-500 text-xs uppercase tracking-[0.15em] hover:!bg-duro-700">
            Save password
          </Button>
          <button type="button" onClick={logout} disabled={busy} className="mt-4 w-full text-center text-sm font-medium text-duro-500 hover:text-duro-700 disabled:opacity-50">
            Log out
          </button>
        </form>
      </div>
    </div>
  );
}
