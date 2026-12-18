"use client";
import { Workspace } from "@/layouts/Workspace";
import { MyTeams } from "@/features/projects/MyTeams";
export default function Page() {
  return <Workspace>{(scope) => <MyTeams {...scope} />}</Workspace>;
}
