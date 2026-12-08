import TextInput from '../../../components/common/TextInput.jsx';
import Button from '../../../components/common/Button.jsx';
import { MailIcon, LockIcon, ArrowRightIcon } from './icons.jsx';

// Square inputs and an uppercase red button, matching the login page's
// full-screen video style. `!` overrides the rounded TailAdmin defaults.
const FIELD = '!rounded-none focus:!border-duro-500 focus:!ring-duro-500/10';

// Two steps: the work email, then the 6-digit code mailed to it.
export default function LoginForm({
  step, email, setEmail, otp, setOtp, rememberMe, setRememberMe,
  errorMessage, infoMessage, isSubmitting, onSubmit,
  onResend, onChangeEmail, resendIn,
}) {
  const onCodeStep = step === 'otp';

  // The form keeps one height on both steps, so the card does not jump or shrink.
  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-[16rem] flex-col">
      {!onCodeStep ? (
        <TextInput
          id="email"
          label="Email"
          type="email"
          variant="boxed"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Enter your work email"
          icon={<MailIcon />}
          className={FIELD}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoFocus
          required
        />
      ) : (
        <>
          <p className="mb-4 text-sm text-gray-700">
            We sent a 6-digit code to <span className="font-semibold">{email}</span>.
            <button
              type="button"
              onClick={onChangeEmail}
              className="ml-2 font-medium text-duro-500 transition-colors hover:text-duro-700"
            >
              Change
            </button>
          </p>
          <TextInput
            id="otp"
            label="One-time code (OTP)"
            type="text"
            variant="boxed"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="Enter the 6-digit code"
            icon={<LockIcon />}
            className={`${FIELD} tracking-[0.4em]`}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            autoFocus
            required
          />
          <div className="mb-5 mt-1 text-sm text-gray-700">
            {resendIn > 0 ? (
              <span>Send the code again in {resendIn}s</span>
            ) : (
              <button
                type="button"
                onClick={onResend}
                disabled={isSubmitting}
                className="font-medium text-duro-500 transition-colors hover:text-duro-700 disabled:opacity-50"
              >
                Send the code again
              </button>
            )}
          </div>
        </>
      )}

      {!onCodeStep && (
        <>
          <p className="-mt-2 mb-4 text-xs text-[#8F7D5A]">We will send a 6-digit code to this email.</p>
          {/* "Remember me" is a local UI preference only: it does not change the session length. */}
          <div className="mb-5 mt-1 flex items-center text-sm">
            <label htmlFor="rememberMe" className="flex items-center gap-2 text-gray-700">
              <input
                id="rememberMe"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-duro-500"
              />
              Remember me
            </label>
          </div>
        </>
      )}

      {infoMessage && (
        <div className="mb-4 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700" role="status">
          {infoMessage}
        </div>
      )}

      {errorMessage && (
        <div className="mb-4 rounded-xl border border-error-500 bg-error-50 p-4 text-sm text-gray-700" role="alert">
          {errorMessage}
        </div>
      )}

      <Button
        type="submit"
        isLoading={isSubmitting}
        className="mt-auto h-12 w-full !rounded-none !bg-duro-500 text-xs uppercase tracking-[0.15em] hover:!bg-duro-700 focus:!ring-duro-500/20"
      >
        {onCodeStep ? 'Verify and Sign In' : 'Send OTP'}
        <ArrowRightIcon />
      </Button>
    </form>
  );
}
