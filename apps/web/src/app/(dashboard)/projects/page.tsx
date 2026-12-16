"use client";
import { Session, SignOut } from "@/features/auth/Session";
import { Brand } from "@/components/shared/Brand";
import { Preferences } from "@/components/shared/Preferences";
import { useTranslations } from "next-intl";
export default function Projects() {
  const t = useTranslations("auth");
  return (
    <Session>
      {({ projects, user }) => (
        <main className="p-6">
          <header className="flex flex-wrap gap-4 items-center justify-between">
            <Brand />
            <Preferences />
            <SignOut />
          </header>
          <h1 className="mt-10">{t("projects")}</h1>
          <p>{user.displayName}</p>
          <div className="grid sm:grid-cols-2 gap-5 mt-8">
            {projects.map((project) => (
              <article className="rounded-lg bg-surface p-6" key={project.id}>
                <small>{project.key}</small>
                <h2 className="text-xl">{project.name}</h2>
                <p>{t("teamCount", { count: project.teams.length })}</p>
              </article>
            ))}
            {!projects.length && t("noAccess")}
          </div>
        </main>
      )}
    </Session>
  );
}
