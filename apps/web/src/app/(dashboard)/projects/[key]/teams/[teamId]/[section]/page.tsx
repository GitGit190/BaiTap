"use client";
import { useTranslations } from "next-intl";
import { Workspace } from "@/layouts/Workspace";
import { Board } from "@/features/tasks/Board";
import { Backlog } from "@/features/tasks/Backlog";
import { Planning } from "@/features/sprints/Planning";
export default function Page() {
  const t = useTranslations("projects");
  return (
    <Workspace>
      {(s) => {
        const { area, project, pair } = s;
        if (!project || !pair) return null;
        const props = { ...s, project };
        if (project.permissions.includes("VIEW_TASK")) {
          if (area === "board") return <Board {...props} key={pair.id} />;
          if (area === "backlog") return <Backlog {...props} key={pair.id} />;
        }
        if (
          project.permissions.includes("VIEW_SPRINT") &&
          (area === "sprints" ||
            (area === "reports" && project.permissions.includes("VIEW_REPORT")))
        )
          return <Planning {...props} key={pair.id} />;
        return t("noAccess");
      }}
    </Workspace>
  );
}
