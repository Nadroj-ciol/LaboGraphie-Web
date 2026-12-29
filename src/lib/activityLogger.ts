import { supabase } from "@/integrations/supabase/client";

export type ActivitySeverity = "info" | "success" | "warning" | "error";

export interface LogActivityParams {
  action: string;
  entityType: string;
  entityId?: string | null;
  entityLabel?: string | null;
  locationPath?: string | null;
  severity?: ActivitySeverity;
  details?: Record<string, unknown>;
}

/**
 * Enregistre un événement dans le journal d'audit `activity_logs` de manière
 * non-bloquante (ne fait jamais échouer l'action métier principale).
 */
export async function logActivity({
  action,
  entityType,
  entityId = null,
  entityLabel = null,
  locationPath,
  severity = "info",
  details = {},
}: LogActivityParams): Promise<void> {
  try {
    const resolvedPath =
      locationPath ??
      (typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : null);
    const userAgent = typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 220) : null;

    await supabase.rpc("record_activity_log" as never, {
      _action: action,
      _entity_type: entityType,
      _entity_id: entityId,
      _entity_label: entityLabel,
      _location_path: resolvedPath,
      _severity: severity,
      _details: details,
      _user_agent: userAgent,
    } as never);
  } catch {
    // Le tracker reste silencieux pour ne jamais bloquer l'UX
  }
}
