import { Navigate, useParams } from "react-router-dom";
import { ENTITIES } from "@/lib/api/entities";
import { EntityGuard } from "@/modules/core/presentation/EntityGuard";
import { ResourceView } from "@/presentation/components/ResourceView";

export default function EntityView() {
  const { entity } = useParams<{ entity: string }>();
  if (!entity || !ENTITIES[entity]) return <Navigate to="/dashboard" replace />;
  return (
    <EntityGuard slug={entity}>
      <ResourceView slug={entity} />
    </EntityGuard>
  );
}
