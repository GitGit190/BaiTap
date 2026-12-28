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
        const { activeSection, project, pair } = s;
        if (!project || !pair) return null;
        const props = { ...s, project };
        if (project.permissions.includes("VIEW_TASK")) {
          if (activeSection === "board")
            return <Board {...props} key={pair.id} />;
          if (activeSection === "backlog")
            return <Backlog {...props} key={pair.id} />;
        }
        if (
          project.permissions.includes("VIEW_SPRINT") &&
          (activeSection === "sprints" ||
            (activeSection === "reports" &&
              project.permissions.includes("VIEW_REPORT")))
        )
          return <Planning {...props} key={pair.id} />;
        return (
          <>
            <div className="team-toolbar">{s.teamSelector}</div>
            {t("noAccess")}
          </>
        );
      }}
    </Workspace>
  );
}
