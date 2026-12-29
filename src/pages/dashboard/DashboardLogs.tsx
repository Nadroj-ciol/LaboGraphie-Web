import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SearchSuggestion, SmartSearchInput } from "@/components/ui/smart-search-input";
import {
  ACTION_LABELS,
  ActivityLog,
  ENTITY_LABELS,
  SEVERITY_META,
  useActivityLogs,
} from "@/hooks/useActivityLogs";
import { useAuth } from "@/hooks/useAuth";
import { format, formatDistanceToNow, isToday } from "date-fns";
import { fr } from "date-fns/locale";
import {
  Activity,
  AlertTriangle,
  Clock,
  Download,
  Loader2,
  MapPin,
  RefreshCw,
  Shield,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

export default function DashboardLogs() {
  const { isAdmin, hasPermission } = useAuth();
  const canView = isAdmin || hasPermission("audit_logs");

  const { data: logs = [], isLoading, isFetching, error, refetch } = useActivityLogs(canView, 300);

  const [search, setSearch] = useState("");
  const [entityFilter, setEntityFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [selectedLog, setSelectedLog] = useState<ActivityLog | null>(null);

  const searchSuggestions = useMemo<SearchSuggestion[]>(() => {
    const items: SearchSuggestion[] = [];
    const seenActors = new Set<string>();
    const seenEntities = new Set<string>();

    for (const log of logs) {
      if (log.actor_name && !seenActors.has(log.actor_name)) {
        seenActors.add(log.actor_name);
        items.push({
          value: log.actor_name,
          label: log.actor_name,
          category: "Acteur",
          sublabel: log.actor_email || undefined,
        });
      }
      if (log.entity_label && !seenEntities.has(log.entity_label)) {
        seenEntities.add(log.entity_label);
        items.push({
          value: log.entity_label,
          label: log.entity_label,
          category: ENTITY_LABELS[log.entity_type] || log.entity_type,
        });
      }
    }
    return items.slice(0, 30);
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (entityFilter !== "all" && log.entity_type !== entityFilter) return false;
      if (actionFilter !== "all" && log.action !== actionFilter) return false;
      if (severityFilter !== "all" && log.severity !== severityFilter) return false;
      if (q) {
        const haystack = [
          log.actor_name,
          log.actor_email,
          log.actor_role,
          log.action,
          ACTION_LABELS[log.action],
          log.entity_type,
          ENTITY_LABELS[log.entity_type],
          log.entity_label,
          log.location_path,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [logs, search, entityFilter, actionFilter, severityFilter]);

  const stats = useMemo(() => {
    const todayCount = logs.filter((l) => isToday(new Date(l.created_at))).length;
    const warningOrError = logs.filter((l) => l.severity === "warning" || l.severity === "error").length;
    const uniqueActors = new Set(logs.map((l) => l.actor_id || l.actor_email || "system")).size;
    return { total: logs.length, todayCount, warningOrError, uniqueActors };
  }, [logs]);

  const hasFilters =
    Boolean(search.trim()) ||
    entityFilter !== "all" ||
    actionFilter !== "all" ||
    severityFilter !== "all";

  const exportCsv = () => {
    if (filteredLogs.length === 0) {
      toast.info("Aucun événement à exporter.");
      return;
    }
    const headers = ["Date", "Acteur", "Email", "Rôle", "Action", "Module", "Élément", "Emplacement", "Gravité"];
    const escapeCell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = filteredLogs.map((l) =>
      [
        format(new Date(l.created_at), "yyyy-MM-dd HH:mm:ss"),
        l.actor_name || "Système",
        l.actor_email || "",
        l.actor_role,
        ACTION_LABELS[l.action] || l.action,
        ENTITY_LABELS[l.entity_type] || l.entity_type,
        l.entity_label || l.entity_id || "",
        l.location_path || "",
        l.severity,
      ]
        .map(escapeCell)
        .join(","),
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `labographie-audit-logs-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${filteredLogs.length} événements exportés en CSV.`);
  };

  if (!canView) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Accès réservé aux administrateurs et aux comptes disposant de la permission Journal d'activité.
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2.5 text-primary">
            <Activity className="w-7 h-7" />
            Journal d'activité & Logs
          </h1>
          <p className="text-muted-foreground mt-1">
            Traçabilité immuable en temps réel : qui a fait quoi, où et à quel moment sur LaboGraphie.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="gap-1.5 rounded-xl"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? "animate-spin" : ""}`} />
            Actualiser
          </Button>
          <Button variant="default" size="sm" onClick={exportCsv} className="gap-1.5 rounded-xl">
            <Download className="w-4 h-4" />
            Exporter CSV
          </Button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="border-border/60">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Événements enregistrés</p>
              <p className="text-2xl font-bold">{stats.total}</p>
            </div>
            <Activity className="w-5 h-5 text-primary" />
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Aujourd'hui</p>
              <p className="text-2xl font-bold text-emerald-600">{stats.todayCount}</p>
            </div>
            <Clock className="w-5 h-5 text-emerald-500" />
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Alertes & erreurs</p>
              <p className="text-2xl font-bold text-amber-600">{stats.warningOrError}</p>
            </div>
            <AlertTriangle className="w-5 h-5 text-amber-500" />
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground">Acteurs tracés</p>
              <p className="text-2xl font-bold text-blue-600">{stats.uniqueActors}</p>
            </div>
            <Users className="w-5 h-5 text-blue-500" />
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <SmartSearchInput
          value={search}
          onChange={setSearch}
          suggestions={searchSuggestions}
          placeholder="Rechercher par acteur, ressource, action ou route..."
          emptySuggestionsLabel="Acteurs & éléments récents"
          className="flex-1"
        />

        <Select value={entityFilter} onValueChange={setEntityFilter}>
          <SelectTrigger className="w-full md:w-[180px]" aria-label="Filtrer par module">
            <SelectValue placeholder="Module" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les modules</SelectItem>
            {Object.entries(ENTITY_LABELS).map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={actionFilter} onValueChange={setActionFilter}>
          <SelectTrigger className="w-full md:w-[180px]" aria-label="Filtrer par action">
            <SelectValue placeholder="Action" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes actions</SelectItem>
            {Object.entries(ACTION_LABELS).map(([key, label]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={severityFilter} onValueChange={setSeverityFilter}>
          <SelectTrigger className="w-full md:w-[150px]" aria-label="Filtrer par gravité">
            <SelectValue placeholder="Gravité" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes gravités</SelectItem>
            <SelectItem value="info">Info</SelectItem>
            <SelectItem value="success">Succès</SelectItem>
            <SelectItem value="warning">Attention</SelectItem>
            <SelectItem value="error">Erreur</SelectItem>
          </SelectContent>
        </Select>

        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setEntityFilter("all");
              setActionFilter("all");
              setSeverityFilter("all");
            }}
            className="gap-1.5 text-muted-foreground"
          >
            <X className="w-4 h-4" />
            Réinitialiser
          </Button>
        )}
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-7 h-7 animate-spin text-primary" />
        </div>
      ) : error ? (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="p-6 text-sm text-destructive">
            Erreur de chargement du journal : {(error as Error).message}
          </CardContent>
        </Card>
      ) : (
        <Card className="border-border/60 overflow-hidden">
          <CardContent className="p-0">
            {filteredLogs.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                Aucun événement d'audit ne correspond à ces filtres.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/40 border-b border-border text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="text-left py-3 px-4 font-semibold">Quand</th>
                      <th className="text-left py-3 px-4 font-semibold">Qui</th>
                      <th className="text-left py-3 px-4 font-semibold">Action & Élément</th>
                      <th className="text-left py-3 px-4 font-semibold">Où</th>
                      <th className="text-left py-3 px-4 font-semibold">Gravité</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {filteredLogs.map((log) => {
                      const sev = SEVERITY_META[log.severity] || SEVERITY_META.info;
                      const createdDate = new Date(log.created_at);
                      return (
                        <tr
                          key={log.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedLog(log)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setSelectedLog(log);
                            }
                          }}
                          className="hover:bg-muted/30 transition-colors cursor-pointer"
                        >
                          <td className="py-3 px-4 whitespace-nowrap">
                            <p className="font-medium text-xs">
                              {format(createdDate, "dd/MM/yyyy HH:mm:ss", { locale: fr })}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {formatDistanceToNow(createdDate, { addSuffix: true, locale: fr })}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-medium text-xs">{log.actor_name || "Système"}</p>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[11px] text-muted-foreground truncate max-w-[160px]">
                                {log.actor_email || "Automatique"}
                              </span>
                              <Badge variant="outline" className="text-[10px] py-0 px-1.5">
                                {log.actor_role}
                              </Badge>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Badge variant="secondary" className="text-[11px]">
                                {ACTION_LABELS[log.action] || log.action}
                              </Badge>
                              <Badge variant="outline" className="text-[11px]">
                                {ENTITY_LABELS[log.entity_type] || log.entity_type}
                              </Badge>
                            </div>
                            {log.entity_label && (
                              <p className="text-xs text-foreground mt-1 line-clamp-1 font-medium">
                                {log.entity_label}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-xs font-mono text-muted-foreground inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 shrink-0" />
                              {log.location_path || "—"}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <Badge variant="outline" className={`text-[11px] ${sev.badgeClass}`}>
                              {sev.label}
                            </Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Detail Sheet */}
      <Sheet open={Boolean(selectedLog)} onOpenChange={(open) => !open && setSelectedLog(null)}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          {selectedLog && (
            <div className="space-y-5">
              <SheetHeader>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className={SEVERITY_META[selectedLog.severity].badgeClass}>
                    {SEVERITY_META[selectedLog.severity].label}
                  </Badge>
                  <Badge variant="secondary">
                    {ACTION_LABELS[selectedLog.action] || selectedLog.action}
                  </Badge>
                </div>
                <SheetTitle className="pt-1">
                  {selectedLog.entity_label || ENTITY_LABELS[selectedLog.entity_type] || selectedLog.entity_type}
                </SheetTitle>
                <SheetDescription>
                  {format(new Date(selectedLog.created_at), "d MMMM yyyy 'à' HH:mm:ss", { locale: fr })}
                </SheetDescription>
              </SheetHeader>

              <div className="space-y-3 text-sm">
                <div className="rounded-xl bg-muted/40 p-3.5 space-y-2 border border-border/60">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Acteur</span>
                    <span className="font-medium text-right">{selectedLog.actor_name || "Système"}</span>
                  </div>
                  {selectedLog.actor_email && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">E-mail</span>
                      <span className="font-mono text-xs text-right">{selectedLog.actor_email}</span>
                    </div>
                  )}
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Rôle</span>
                    <span className="font-medium flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5 text-primary" />
                      {selectedLog.actor_role}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Module</span>
                    <span className="font-medium">
                      {ENTITY_LABELS[selectedLog.entity_type] || selectedLog.entity_type}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Emplacement</span>
                    <span className="font-mono text-xs text-right">{selectedLog.location_path || "—"}</span>
                  </div>
                  {selectedLog.entity_id && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">ID Ressource</span>
                      <span className="font-mono text-[11px] text-right truncate max-w-[220px]">
                        {selectedLog.entity_id}
                      </span>
                    </div>
                  )}
                </div>

                {selectedLog.details && Object.keys(selectedLog.details).length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Détails techniques (JSON)
                    </p>
                    <pre className="rounded-xl bg-muted p-3 text-xs font-mono overflow-x-auto border border-border">
                      {JSON.stringify(selectedLog.details, null, 2)}
                    </pre>
                  </div>
                )}

                {selectedLog.user_agent && (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Navigateur / Appareil
                    </p>
                    <p className="text-xs text-muted-foreground font-mono break-all">
                      {selectedLog.user_agent}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
