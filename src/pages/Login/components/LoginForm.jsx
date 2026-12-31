import TextInput from '../../../components/common/TextInput.jsx';
import Button from '../../../components/common/Button.jsx';
import { MailIcon, LockIcon, ArrowRightIcon } from './icons.jsx';

// Square inputs and an uppercase red button, matching the login page's
// full-screen video style. `!` overrides the rounded TailAdmin defaults.
const FIELD = '!rounded-none focus:!border-duro-500 focus:!ring-duro-500/10';

// Work email + password. (The OTP login form is in git history; the
// employee-login-otp function stays deployed so it can come back.)
export default function LoginForm({ email, setEmail, password, setPassword, errorMessage, isSubmitting, onSubmit }) {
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
        type="password"
        variant="boxed"
        autoComplete="current-password"
        placeholder="Enter your password"
        icon={<LockIcon />}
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
