import { notFound } from "next/navigation";
import { ENTITIES } from "@/lib/api/entities";
import { ResourceView } from "@/components/ResourceView";

export default async function EntityPage({
  params,
}: {
  params: Promise<{ entity: string }>;
}) {
  const { entity } = await params;
  const cfg = ENTITIES[entity];
  if (!cfg) notFound();
  return <ResourceView cfg={cfg} />;
}
