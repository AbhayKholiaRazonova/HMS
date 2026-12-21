import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { useState, useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowRight, ChevronDown, Users, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { Field, PasswordInput, PasswordStrength } from "@/components/common";
import { users, password, otp } from "@/mocks/data";
import { run, useAuth } from "@/app/store";
import { strong } from "@/services/mockApi";
import { toast } from "sonner";
const pages = {
  "/login": [
    "Welcome back",
    "Sign in to your hospital workspace.",
    "Sign in",
    "login",
  ],
  "/forgot-password": [
    "Forgot password?",
    "Enter your email or username to request a reset link.",
    "Send reset instructions",
    "forgotPassword",
  ],
  "/reset-password": [
    "Reset password",
    "Choose a new demo password.",
    "Reset password",
    "resetPassword",
  ],
  "/settings/change-password": [
    "Change password",
    "Changing your password signs you out.",
    "Save password",
    "changePassword",
  ],
  "/verify-mfa": [
    "Verify your identity",
    "Enter the six-digit code from your authenticator.",
    "Verify code",
    "verifyMfa",
  ],
};
export default function Auth() {
  const { pathname, search } = useLocation(),
    go = useNavigate(),
    auth = useAuth(),
    { busy } = useSelector((s) => s.preferences);
  const [title, desc, submit, action] = pages[pathname],
    login = action === "login",
    forgot = action === "forgotPassword",
    mfa = action === "verifyMfa",
    reset = action === "resetPassword";
  const [accountsOpen, setAccountsOpen] = useState(false);
  const { register, handleSubmit, control, setValue } = useForm(),
    value = useWatch({ control, name: "password", defaultValue: "" });
  const [remember, setRemember] = useState(false),
    [code, setCode] = useState(""),
    [sent, setSent] = useState(""),
    [error, setError] = useState(""),
    [time, tick] = useState(Date.now);
  useEffect(() => {
    if (mfa) {
      const i = setInterval(() => tick(Date.now()), 1000);
      return () => clearInterval(i);
    }
  }, [mfa]);
  const token = new URLSearchParams(search).get("token"),
    link = JSON.parse(sessionStorage.reset || "{}"),
    invalid = reset && (!token || token !== link.token || time >= link.until);
  const back = (
    <Link
      className="block text-center mt-6"
      to="/login"
      onClick={() => run("cancel")}
    >
      Back to sign in
    </Link>
  );
  if (invalid)
    return (
      <>
        <h1>Invalid or expired link</h1>
        <Link to="/forgot-password">Request another link</Link>
        {back}
      </>
    );
  if (sent)
    return (
      <>
        <h1>Request received</h1>
        <p>
          If the account exists, reset instructions will be available. No email
          was sent.
        </p>
        <Link to={"/reset-password?token=" + sent}>
          Open simulated reset link
        </Link>
        {back}
      </>
    );
  function send(data) {
    if ((login || forgot) && !data.identifier.trim())
      return setError("Enter an email or username");
    if (
      !login &&
      !forgot &&
      !mfa &&
      (!strong.safeParse(value).success || data.confirm !== value)
    )
      return setError("Meet the requirements and confirm the same password.");
    setError("");
    run(
      action,
      [forgot ? data.identifier : mfa ? code : { ...data, token, remember }],
      (result) => {
        if (forgot) return setSent(result);
        if (login || mfa) return go(result, { replace: true });
        toast.success("Password updated. Sign in again.");
        go("/login", { replace: true });
      },
    ).then(() => setError(store.getState().preferences.error));
  }
  const seconds = Math.ceil((auth.resend - time) / 1000);
  return (
    <>
      <h1 className="text-4xl">{title}</h1>
      <p className="mt-2 mb-8 text-base">{desc}</p>
      <form className="grid gap-5" onSubmit={handleSubmit(send)}>
        {(login || forgot) && (
          <Field
            label="Email or username"
            autoComplete="username"
            placeholder="you@hospital.com"
            required
            {...register("identifier")}
          />
        )}
        {login && (
          <>
            <PasswordInput
              autoComplete="current-password"
              required
              placeholder="Enter your password"
              {...register("password")}
            />
            <div className="flex justify-between gap-2">
              <label className="flex items-center gap-2">
                <Checkbox checked={remember} onCheckedChange={setRemember} />
                Remember me
              </label>
              <Link to="/forgot-password">Forgot password?</Link>
            </div>
          </>
        )}
        {mfa && (
          <>
            <InputOTP
              aria-label="Verification code"
              maxLength={6}
              value={code}
              onChange={setCode}
              pattern="[0-9]*"
            >
              <InputOTPGroup>
                {Array.from({ length: 6 }, (_, i) => (
                  <InputOTPSlot key={i} index={i} className="size-11" />
                ))}
              </InputOTPGroup>
            </InputOTP>
            <p>
              Demo OTP · {otp} {time >= auth.until && "· Code expired"}
            </p>
            <Button
              type="button"
              variant="outline"
              disabled={seconds > 0}
              onClick={() =>
                run("resendMfa", [], () => setCode(""), "New code issued")
              }
            >
              Resend OTP {seconds > 0 && seconds + "s"}
            </Button>
          </>
        )}
        {!mfa && !login && !forgot && (
          <>
            {!reset && (
              <PasswordInput
                label="Current password"
                required
                {...register("current")}
              />
            )}
            <PasswordInput
              label="New password"
              required
              {...register("password")}
            />
            <PasswordStrength value={value} />
            <PasswordInput
              label="Confirm new password"
              required
              {...register("confirm")}
            />
          </>
        )}
        {error && (
          <div role="alert" className="text-destructive">
            {error}
          </div>
        )}
        <Button
          className="h-12 text-base"
          disabled={busy || (mfa && code.length !== 6)}
        >
          {busy ? (
            <LoaderCircle className="animate-spin" />
          ) : (
            <>
              {submit}
              <ArrowRight />
            </>
          )}
        </Button>
      </form>
      {login ? (
        <Popover open={accountsOpen} onOpenChange={setAccountsOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="group mt-7 w-full justify-start gap-3 p-4 h-auto bg-muted/40"
            >
              <Users className="text-primary" size={19} />
              Demo accounts
              <ChevronDown
                className="ml-auto group-data-[state=open]:rotate-180"
                size={16}
              />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            aria-label="Demo accounts"
            align="start"
            collisionPadding={12}
            sideOffset={8}
            className="w-[var(--radix-popover-trigger-width)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto overscroll-contain p-3"
          >
            <p className="mb-2">Initial password · {password}</p>
            <div className="max-h-52 overflow-y-auto overscroll-contain">
              {users.map((u) => (
                <Button
                  key={u.id}
                  type="button"
                  className="w-full justify-start h-auto flex-col items-start"
                  variant="ghost"
                  onClick={() => {
                    setValue("identifier", u.email);
                    setValue("password", password);
                    setAccountsOpen(false);
                  }}
                >
                  {u.designation}
                  <small>{u.email}</small>
                </Button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      ) : (
        !auth.user && back
      )}
    </>
  );
}
import { store } from "@/app/store";
