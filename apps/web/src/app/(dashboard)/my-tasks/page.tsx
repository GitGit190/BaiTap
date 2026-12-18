"use client";
import { Workspace } from "@/layouts/Workspace";
import { MyTasks } from "@/features/tasks/MyTasks";
export default function Page() {
  return <Workspace>{(scope) => <MyTasks {...scope} />}</Workspace>;
}
