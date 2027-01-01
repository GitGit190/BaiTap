"use client";
import type { ReactNode } from "react";
import { Workspace } from "@/layouts/Workspace";
import { ConfigurationProvider } from "@/features/configuration/ConfigurationProvider";
import { ConfigurationReader } from "@/features/configuration/ConfigurationReader";

export default function ConfigurationLayout({ children }: { children: ReactNode }) {
  return (
    <Workspace>
      {(scope) =>
        scope.project && scope.admin && !scope.project.archivedAt ? (
          <ConfigurationProvider {...scope} project={scope.project}>
            {children}
          </ConfigurationProvider>
        ) : scope.project ? (
          <ConfigurationReader path={scope.projectApiPath}>
            {children}
          </ConfigurationReader>
        ) : null
      }
    </Workspace>
  );
}
