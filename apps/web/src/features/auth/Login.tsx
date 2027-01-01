"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRightIcon,
  EyeOpenIcon,
  EyeClosedIcon,
  PersonIcon,
  LockClosedIcon,
  CheckIcon,
  MixIcon,
  Pencil1Icon,
} from "@radix-ui/react-icons";
import { useTranslations } from "next-intl";
import { loginSchema } from "@colen/shared";
import { Brand } from "@/components/shared/Brand";
import { Preferences } from "@/components/shared/Preferences";
import { authApi } from "@/services/authApi";

export function Login() {
  const t = useTranslations("auth"),
    c = useTranslations("common");
  const [visible, toggle] = useState(false);
  const [login, result] = authApi.useLoginMutation();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const status =
    result.error && "status" in result.error ? result.error.status : null;
  return (
    <main className="entry">
      <header>
        <Brand />
        <Preferences />
      </header>
      <section className="sign">
        <form noValidate onSubmit={handleSubmit((values) => login(values))}>
          <h1>{t("title")}</h1>
          <p className="mb-8 text-text-muted">{t("subtitle")}</p>
          <label>
            {t("email")}
            <input
              type="email"
              autoComplete="username"
              placeholder="name@colen.test"
              {...register("email")}
            />
          </label>
          {errors.email && <span role="alert">{t("invalid")}</span>}
          <label>
            {t("password")}
            <span className="password">
              <input
                type={visible ? "text" : "password"}
                autoComplete="current-password"
                placeholder="••••••••"
                {...register("password")}
              />
              <button
                type="button"
                aria-label={t(visible ? "hide" : "show")}
                onClick={() => toggle(!visible)}
              >
                {visible ? <EyeClosedIcon /> : <EyeOpenIcon />}
              </button>
            </span>
          </label>
          {errors.password && <span role="alert">{t("missing")}</span>}
          {result.isError && (
            <span role="alert">
              {status === 401
                ? t("wrong")
                : status === 429
                  ? t("limit")
                  : c("offline")}
            </span>
          )}
          <button className="primary" type="submit" disabled={result.isLoading}>
            {result.isLoading ? c("loading") : t("signIn")}
            <ArrowRightIcon />
          </button>
          <div className="demo">
            <p>{t("demo")}</p>
            <div>
              {(["admin", "member"] as const).map((key) => (
                <button
                  type="button"
                  className="secondary"
                  key={key}
                  onClick={() => {
                    result.reset();
                    reset({
                      email:
                        (key === "admin" ? "admin" : "thaibao") + "@colen.test",
                      password: "ColenDemo!24",
                    });
                  }}
                >
                  {key === "admin" ? <LockClosedIcon /> : <PersonIcon />}
                  {t(key)}
                </button>
              ))}
            </div>
          </div>
        </form>
      </section>
      <aside className="poster" aria-hidden>
        <div className="poster-copy">
          <strong>{t("slogan")}</strong>
          <p>{t("line")}</p>
        </div>
        <div className="preview">
          {[Pencil1Icon, MixIcon, CheckIcon].map((Icon, i) => (
            <div key={i} className="preview-card">
              <span>
                <Icon width={21} height={21} />
              </span>
              <div>
                <small>COL-{24 + i}</small>
                <p>{t(["draft", "review", "done"][i])}</p>
              </div>
              <b>{["MN", "AT", "LL"][i]}</b>
            </div>
          ))}
        </div>
      </aside>
    </main>
  );
}
