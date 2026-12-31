import { useState } from 'react';
import TextInput from '../../../components/common/TextInput.jsx';
import Button from '../../../components/common/Button.jsx';
import { MailIcon, LockIcon, ArrowRightIcon } from './icons.jsx';

// Square inputs and an uppercase red button, matching the login page's
// full-screen video style. `!` overrides the rounded TailAdmin defaults.
const FIELD = '!rounded-none focus:!border-duro-500 focus:!ring-duro-500/10';

// Work email + password. (The OTP login form is in git history; the
// employee-login-otp function stays deployed so it can come back.)
export default function LoginForm({ email, setEmail, password, setPassword, errorMessage, isSubmitting, onSubmit }) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col">
      <TextInput
        id="email"
        label="Email"
        type="email"
        variant="boxed"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="name@duroply.com"
        icon={<MailIcon />}
        className={FIELD}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoFocus
        required
      />
      <TextInput
        id="password"
        label="Password"
        type={showPassword ? 'text' : 'password'}
        variant="boxed"
        autoComplete="current-password"
        placeholder="Enter your password"
        icon={<LockIcon />}
        trailing={
          // 🙈 = hidden (eyes closed), 🐵 = visible (eyes open)
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            title={showPassword ? 'Hide password' : 'Show password'}
            className="flex h-8 w-8 items-center justify-center text-xl leading-none transition-transform hover:scale-110 focus:outline-none"
          >
            <span aria-hidden="true">{showPassword ? '🐵' : '🙈'}</span>
          </button>
        }
        className={FIELD}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />

      {errorMessage && (
        <div className="mb-4 rounded-xl border border-error-500 bg-error-50 p-4 text-sm text-gray-700" role="alert">
          {errorMessage}
        </div>
      )}

      <Button
        type="submit"
        isLoading={isSubmitting}
        className="mt-6 h-12 w-full !rounded-none !bg-duro-500 text-xs uppercase tracking-[0.15em] hover:!bg-duro-700 focus:!ring-duro-500/20"
      >
        Sign in
        <ArrowRightIcon />
      </Button>
    </form>
  );
}
