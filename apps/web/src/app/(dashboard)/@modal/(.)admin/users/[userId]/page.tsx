"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Dialog } from "radix-ui";
import { Cross2Icon } from "@radix-ui/react-icons";
import { Workspace } from "@/layouts/Workspace";
import { UserDetail } from "@/features/users/UserDetail";

export default function InterceptedUserDetail({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const router = useRouter();
  const common = useTranslations("common");
  const projects = useTranslations("projects");
  const { userId } = use(params);
  return (
    <Workspace overlay>
      {(scope) => (
        <Dialog.Root open onOpenChange={(open) => !open && router.back()}>
          <Dialog.Portal>
            <Dialog.Overlay className="scrim user-detail-scrim" />
            <Dialog.Content
              className="user-detail-overlay"
              aria-describedby={undefined}
              onCloseAutoFocus={(event) => event.preventDefault()}
            >
              <div className="user-detail-overlay-header">
                <Dialog.Title className="sr-only">
                  {projects("userDetail")}
                </Dialog.Title>
                <Dialog.Close
                  type="button"
                  className="icon-button"
                  aria-label={common("close")}
                >
                  <Cross2Icon />
                </Dialog.Close>
              </div>
              <div className="user-detail-overlay-content">
                <UserDetail userId={userId} scope={scope} />
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </Workspace>
  );
}
