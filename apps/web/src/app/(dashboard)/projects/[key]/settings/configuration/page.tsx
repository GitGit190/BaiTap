import { redirect } from "next/navigation";

export default async function ConfigurationPage({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  redirect(
    "/projects/" + encodeURIComponent(key) + "/settings/configuration/types",
  );
}
