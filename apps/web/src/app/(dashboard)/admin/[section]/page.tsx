"use client";
import { Workspace } from "@/layouts/Workspace";
import { Directory } from "@/features/projects/Projects";
import { notFound, useParams } from "next/navigation";
export default function Page() {
  const { section } = useParams();
  if (section !== "users" && section !== "teams") notFound();
  return <Workspace>{(scope) => <Directory {...scope} />}</Workspace>;
}
