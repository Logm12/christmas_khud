"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Container } from "@/components/layout/Container";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { Button, Card, Input } from "@/components/ui";
import { ApiError, getLocalizedApiErrorMessage } from "@/shared/contracts";
import { AdminHeader } from "./AdminHeader";
import { useAdminSession } from "./useAdminSession";

export function AdminLoginView() {
  const router = useRouter();
  const { locale, t } = useLanguage();
  const { authenticated, loading: sessionLoading, login } = useAdminSession();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!sessionLoading && authenticated) {
      router.replace("/admin");
    }
  }, [authenticated, router, sessionLoading]);

  const handleSubmit = async () => {
    if (submitting) return;
    if (!username.trim() || !password.trim()) {
      setError(t.admin.loginRequiredError);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await login({ username: username.trim(), password });
      router.replace("/admin");
    } catch (err: unknown) {
      const apiErr = err instanceof ApiError ? err : ApiError.fromNetwork(err);
      if (apiErr.code === "UNAUTHENTICATED") {
        setError(t.admin.invalidCredentialsError);
      } else {
        setError(getLocalizedApiErrorMessage(apiErr, locale));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <AdminHeader />
      <main className="flex flex-1 items-center py-12">
        <Container className="flex justify-center">
          <Card className="w-full max-w-md border border-border bg-page p-6 sm:p-8">
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                void handleSubmit();
              }}
              className="space-y-5"
            >
              <h1 className="text-center font-heading text-3xl font-black text-ink">
                {t.admin.loginTitle}
              </h1>

              {error ? (
                <p
                  role="alert"
                  className="rounded-[var(--radius-control)] border border-error/50 bg-card/60 px-4 py-2.5 text-sm font-medium text-error"
                >
                  {error}
                </p>
              ) : null}

              <Input
                name="username"
                required
                autoComplete="username"
                label={t.admin.usernameLabel}
                placeholder={t.admin.usernamePlaceholder}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  setError(null);
                }}
              />

              <Input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                label={t.admin.passwordLabel}
                placeholder={t.admin.passwordPlaceholder}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
              />

              <div className="flex justify-center pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  loading={submitting}
                  loadingLabel={t.admin.loggingInButton}
                >
                  {t.admin.loginButton}
                </Button>
              </div>
            </form>
          </Card>
        </Container>
      </main>
    </>
  );
}
