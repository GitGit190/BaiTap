"use client";
import { Brand } from "@/components/shared/Brand";
import { Preferences } from "@/components/shared/Preferences";
import { baseApi } from "@/services/baseApi";
import { useTranslations } from "next-intl";
export default function Home() {
  const t = useTranslations("common");
  const { isLoading, isError, refetch } = baseApi.useHealthQuery();
  return (
    <main className="grid place-content-center min-h-dvh gap-6">
      <Brand />
      <Preferences />
      <p role="status">
        {t(isLoading ? "loading" : isError ? "offline" : "ready")}
      </p>
      {isError && <button onClick={() => refetch()}>{t("retry")}</button>}
    </main>
  );
}
