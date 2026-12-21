import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Eye, EyeOff, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { fetchOwnProfile, roleLanding, useAdminAuth } from "@/lib/admin/auth";
import { Brand } from "@/components/rozenx/shell";
import { registerAdminI18n } from "@/lib/i18n/admin";

/**
 * Real admin sign-in (no shell, no sign-up anywhere):
 * - credential failure always shows the generic message (never field-specific);
 *   rate-limit text from the auth server is passed through verbatim;
 * - a valid session whose profile is missing/inactive (suspended account,
 *   indistinguishable from no-profile under RLS own-read) is signed out with
 *   the suspended notice;
 * - success lands on the role home (viewer → /admin/analytics).
 * No denied URL is ever stored as a post-login target.
 */
export function LoginCard() {
  const { t, i18n } = useTranslation();
  registerAdminI18n(i18n);
  const navigate = useNavigate();
  const auth = useAdminAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const suspendedHandledRef = useRef(false);
  const emailRef = useRef<HTMLInputElement>(null);

  // Notices handed over by the admin layout via ?reason=expired|suspended.
  const search = useSearch({ strict: false }) as { reason?: string };
  useEffect(() => {
    if (search.reason === "expired") setErrorKey("adminLoginSessionExpired");
    if (search.reason === "suspended") setErrorKey("adminLoginSuspended");
  }, [search.reason]);

  // Already signed in → role landing (admin layout also enforces this).
  useEffect(() => {
    if (auth.status === "authed" && auth.role) {
      void navigate({ to: roleLanding(auth.role) as never });
    }
  }, [auth.status, auth.role, navigate]);

  // Session exists but profile is not readable (suspended): sign out once
  // and show the suspended notice.
  useEffect(() => {
    if (auth.status === "suspended" && !suspendedHandledRef.current) {
      suspendedHandledRef.current = true;
      setErrorKey("adminLoginSuspended");
      setErrorText(null);
      void auth.signOut();
    }
  }, [auth]);

  // Move focus to the error summary for screen-reader users (aria-live below
  // also announces it); keep focus on the form after a failed attempt.
  useEffect(() => {
    if (errorKey || errorText) {
      emailRef.current?.focus();
    }
  }, [errorKey, errorText]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrorKey(null);
    setErrorText(null);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error || !data.user) {
        const message = error?.message ?? "";
        // Rate limiting is the one server message safe to surface verbatim
        // (GoTrue surfaces "Rate limit exceeded" / "Too many requests").
        if (/rate|too many/i.test(message)) {
          setErrorText(message);
        } else {
          setErrorKey("adminLoginInvalid");
        }
        return;
      }
      const { profile, error: profileError } = await fetchOwnProfile(supabase, data.user.id);
      if (profileError) {
        setErrorKey("adminLoginInvalid");
        await supabase.auth.signOut().catch(() => undefined);
        return;
      }
      if (!profile || !profile.is_active) {
        suspendedHandledRef.current = true;
        setErrorKey("adminLoginSuspended");
        await supabase.auth.signOut().catch(() => undefined);
        return;
      }
      await navigate({ to: roleLanding(profile.role) as never });
    } catch {
      setErrorKey("adminLoginInvalid");
    } finally {
      setSubmitting(false);
    }
  }

  const alertText = errorText ?? (errorKey ? t(errorKey) : null);

  return (
    <main
      id="admin-main"
      tabIndex={-1}
      className="flex min-h-svh items-center justify-center bg-background px-4 py-10"
    >
      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center">
          <Brand />
          <CardTitle className="mt-3 text-xl">{t("login")}</CardTitle>
          <CardDescription>{t("admin")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} noValidate className="space-y-4">
            {alertText ? (
              <div
                role="alert"
                aria-live="assertive"
                className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span>{alertText}</span>
              </div>
            ) : null}
            <div className="space-y-2" dir="ltr">
              <Label htmlFor="admin-login-email">{t("adminLoginEmail")}</Label>
              <Input
                ref={emailRef}
                id="admin-login-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                aria-invalid={alertText ? true : undefined}
              />
            </div>
            <div className="space-y-2" dir="ltr">
              <Label htmlFor="admin-login-password">{t("adminLoginPassword")}</Label>
              <div className="relative">
                <Input
                  id="admin-login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pe-11"
                  aria-invalid={alertText ? true : undefined}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute end-1 top-1/2 size-9 -translate-y-1/2"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={
                    showPassword ? t("adminLoginHidePassword") : t("adminLoginShowPassword")
                  }
                  aria-pressed={showPassword}
                >
                  {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </Button>
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? t("adminLoginSigningIn") : t("adminLoginSubmit")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
