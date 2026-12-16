"use client";
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { authApi } from "@/services/authApi";
import { baseApi } from "@/services/baseApi";
import { useAppDispatch } from "@/store/hooks";
import { Login } from "./Login";
import type { SessionProfile } from "@colen/shared";

export function Session({
  children,
}: {
  children: (profile: SessionProfile) => React.ReactNode;
}) {
  const { data, error, refetch } = authApi.useMeQuery(undefined, {
    refetchOnMountOrArgChange: true,
    pollingInterval: 30000,
    skipPollingIfUnfocused: true,
  });
  const path = usePathname(),
    router = useRouter();
  const c = useTranslations("common");
  const denied = error && "status" in error && error.status === 401;
  useEffect(() => {
    if (denied && path != "/login") window.location.replace("/login");
    else if (data && !error && (path === "/login" || path === "/"))
      router.replace("/projects");
  }, [data, denied, error, path, router]);
  if (denied) return <Login />;
  if (error)
    return (
      <div className="center">
        <p>{c("offline")}</p>
        <button className="secondary" onClick={() => refetch()}>
          {c("retry")}
        </button>
      </div>
    );
  if (!data || path === "/login" || path === "/")
    return (
      <div className="center" role="status">
        {c("loading")}
      </div>
    );
  return children(data);
}
export function SignOut() {
  const dispatch = useAppDispatch(),
    t = useTranslations("auth"),
    c = useTranslations("common");
  const [logout, result] = authApi.useLogoutMutation();
  return (
    <button
      className="secondary"
      disabled={result.isLoading}
      onClick={async () => {
        const response = await logout();
        if (
          !response.error ||
          ("status" in response.error && response.error.status === 401)
        ) {
          for (const req of dispatch(baseApi.util.getRunningQueriesThunk()))
            req.abort();
          dispatch(baseApi.util.resetApiState());
          // Session owns the redirect once the refreshed profile returns 401.
        }
      }}
    >
      {result.isError ? c("retry") : t("signOut")}
    </button>
  );
}
