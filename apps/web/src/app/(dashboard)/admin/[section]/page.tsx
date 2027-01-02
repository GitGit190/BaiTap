"use client";
import { Suspense } from "react";
import { ContentSkeleton } from "@/components/ui/Skeleton";
import { Workspace } from "@/layouts/Workspace";
import { Directory } from "@/features/projects/Directory";
import { notFound, useParams } from "next/navigation";
export default function Page() {
  const { section } = useParams();
  if (section !== "users" && section !== "teams") notFound();
  return (
    <Workspace>
      {(scope) => (
        <Suspense fallback={<ContentSkeleton />}>
          <Directory {...scope} />
        </Suspense>
      )}
    </Workspace>
  );
}
