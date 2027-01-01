import { redirect } from "next/navigation";

export default async function ConfigurationSection({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  redirect("/projects/" + encodeURIComponent(key) + "/form-and-project-element/project-element");
}
