"use client";
import type { ReactNode } from "react";
import { Workspace } from "@/layouts/Workspace";
import { ConfigurationProvider } from "@/features/configuration/ConfigurationProvider";

export default function ConfigurationLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Workspace>
      {(scope) =>
        scope.project && scope.admin && !scope.project.archivedAt ? (
          <ConfigurationProvider {...scope} project={scope.project}>
            {children}
          </ConfigurationProvider>
        ) : null
      }
    </Workspace>
  );
}
