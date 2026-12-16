"use client";
import { Workspace } from "@/layouts/Workspace";
import { Projects } from "@/features/projects/Projects";
export default function Page() {
  return <Workspace>{(scope) => <Projects {...scope} />}</Workspace>;
}
