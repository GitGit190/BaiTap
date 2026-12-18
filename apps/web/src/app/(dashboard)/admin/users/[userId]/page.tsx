"use client";

import { useParams } from "next/navigation";
import { Workspace } from "@/layouts/Workspace";
import { UserDetail } from "@/features/users/UserDetail";

export default function Page() {
  const { userId } = useParams<{ userId: string }>();
  return (
    <Workspace>
      {(scope) => <UserDetail key={userId} userId={userId} scope={scope} />}
    </Workspace>
  );
}
