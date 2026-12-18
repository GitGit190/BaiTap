"use client";
import { DropdownMenu, Popover } from "radix-ui";
import { DotsVerticalIcon, ExitIcon } from "@radix-ui/react-icons";
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { authApi } from "@/services/authApi";
import { baseApi } from "@/services/baseApi";
import { useAppDispatch } from "@/store/hooks";
import { Login } from "./Login";
import { RouteSkeleton } from "@/components/ui/Skeleton";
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
  if (!data || path === "/login" || path === "/") return <RouteSkeleton />;
  return children(data);
}
export function AccountMenu({
  preferences,
  email,
}: {
  preferences?: React.ReactNode;
  email?: string;
}) {
  const dispatch = useAppDispatch(),
    t = useTranslations("auth"),
    c = useTranslations("common");
  const [logout, result] = authApi.useLogoutMutation();

  async function signOut() {
    const response = await logout();
    if (
      !response.error ||
      ("status" in response.error && response.error.status === 401)
    ) {
      for (const req of dispatch(baseApi.util.getRunningQueriesThunk())) {
        req.abort();
      }
      dispatch(baseApi.util.resetApiState());
      // Session owns the redirect once the refreshed profile returns 401.
    }
  }

  const trigger = (
    <button
      type="button"
      className="icon-button account-more"
      aria-label={t("accountMenu")}
    >
      <DotsVerticalIcon width={18} height={18} aria-hidden />
    </button>
  );
  const signOutContent = (
    <>
      <ExitIcon aria-hidden />
      {result.isError ? c("retry") : t("signOut")}
    </>
  );

  if (preferences) {
    return (
      <Popover.Root>
        <Popover.Trigger asChild>{trigger}</Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            aria-label={t("accountMenu")}
            className="compact-account-popover"
            align="end"
            sideOffset={8}
            collisionPadding={8}
          >
            {email && <p className="compact-account-email">{email}</p>}
            <div className="compact-account-preferences">{preferences}</div>
            <button
              type="button"
              className="option"
              disabled={result.isLoading}
              onClick={signOut}
            >
              {signOutContent}
            </button>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    );
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="menu account-menu"
          side="top"
          align="end"
          sideOffset={6}
          collisionPadding={8}
        >
          <DropdownMenu.Item
            className="option"
            disabled={result.isLoading}
            onSelect={(event) => {
              event.preventDefault();
              void signOut();
            }}
          >
            {signOutContent}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
