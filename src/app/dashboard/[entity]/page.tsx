import { notFound } from "next/navigation";
import { ENTITIES } from "@/lib/api/entities";
import { EntityGuard } from "@/modules/core/presentation/EntityGuard";
import { ResourceView } from "@/components/ResourceView";

export default async function EntityPage({
  params,
}: {
  params: Promise<{ entity: string }>;
}) {
  const { entity } = await params;
  if (!ENTITIES[entity]) notFound();
  return (
    <EntityGuard slug={entity}>
      <ResourceView slug={entity} />
    </EntityGuard>
  );
}
