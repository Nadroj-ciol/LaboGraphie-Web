import { LocalizedLink as Link } from "@/components/LocalizedLink";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { site } from "@/data/site";
import { useAuth } from "@/hooks/useAuth";
import { PROJECT_STATUS_META, ProjectStatus, useUserProjects } from "@/hooks/useProjects";
import { TASK_STATUS_META, useClientVisibleTasks } from "@/hooks/useTasks";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { WhatsAppIcon } from "@/components/BrandIcons";
import {
  Calendar,
  CheckCircle2,
  Circle,
  ExternalLink,
  FolderKanban,
  Plus,
} from "lucide-react";

const ORDERED_STAGES: ProjectStatus[] = [
  "scoping",
  "design",
  "development",
  "testing",
  "delivered",
];

export default function UserProjects() {
  const { user } = useAuth();
  const { data: projects = [], isLoading } = useUserProjects(user?.id, user?.email);
  const { data: visibleTasks = [] } = useClientVisibleTasks(projects.map((p) => p.id));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary">Mes projets & commandes</h1>
          <p className="text-muted-foreground mt-1">
            Suivez en temps réel l'avancement de vos projets réalisés par LaboGraphie
          </p>
        </div>
        <Link to="/quote">
          <Button className="rounded-full">
            <Plus className="w-4 h-4 mr-2" />
            Nouveau projet
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <div className="text-center py-12">
          <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-muted-foreground">Chargement de vos projets...</p>
        </div>
      ) : projects.length > 0 ? (
        <div className="space-y-6">
          {projects.map((project) => {
            const meta = PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.scoping;
            const stageIdx =
              project.status === "maintenance"
                ? ORDERED_STAGES.length - 1
                : ORDERED_STAGES.indexOf(project.status);

            return (
              <Card key={project.id} className="bg-card border-border overflow-hidden">
                <CardHeader className="border-b border-border/60 bg-muted/20">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div>
                      <CardTitle className="text-xl text-primary">{project.title}</CardTitle>
                      {project.description && (
                        <p className="text-sm text-muted-foreground mt-1">{project.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className={meta.colorClass}>{meta.label}</Badge>
                      <Badge variant="outline" className="font-bold">
                        {project.progress} %
                      </Badge>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="pt-6 space-y-6">
                  {/* Barre de progression & étapes */}
                  <div className="space-y-3">
                    <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all duration-500"
                        style={{ width: `${project.progress}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-5 gap-2">
                      {ORDERED_STAGES.map((stage, idx) => {
                        const reached = stageIdx >= idx;
                        return (
                          <div key={stage} className="text-center">
                            <span
                              className={`text-xs ${
                                reached ? "font-semibold text-primary" : "text-muted-foreground"
                              }`}
                            >
                              {PROJECT_STATUS_META[stage].label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dernière mise à jour équipe */}
                  {project.latest_update && (
                    <div className="p-4 rounded-xl bg-primary/5 border border-primary/15">
                      <p className="text-xs font-semibold uppercase tracking-wider text-primary mb-1">
                        Dernière mise à jour de l'équipe
                      </p>
                      <p className="text-sm text-foreground">{project.latest_update}</p>
                    </div>
                  )}

                  {/* Jalons */}
                  {project.milestones && project.milestones.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-sm font-semibold text-foreground">Jalons clés</h4>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {project.milestones.map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center gap-2.5 p-2.5 rounded-lg bg-muted/40 border border-border/50 text-sm"
                          >
                            {m.done ? (
                              <CheckCircle2 className="h-4 w-4 text-green-600 flex-shrink-0" />
                            ) : (
                              <Circle className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                            )}
                            <span className={m.done ? "text-foreground" : "text-muted-foreground"}>
                              {m.title}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Tâches partagées avec le client */}
                  {(() => {
                    const projectVisibleTasks = visibleTasks.filter((t) => t.project_id === project.id);
                    if (projectVisibleTasks.length === 0) return null;
                    return (
                      <div className="space-y-2">
                        <h4 className="text-sm font-semibold text-foreground">Actions & étapes suivies</h4>
                        <div className="space-y-2">
                          {projectVisibleTasks.map((t) => (
                            <div
                              key={t.id}
                              className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-muted/30 border border-border/50 text-sm"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {t.status === "done" ? (
                                  <CheckCircle2 className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                                ) : (
                                  <Circle className="h-4 w-4 text-primary/70 flex-shrink-0" />
                                )}
                                <span className={t.status === "done" ? "line-through text-muted-foreground" : "text-foreground"}>
                                  {t.title}
                                </span>
                              </div>
                              <Badge variant="outline" className={`text-[11px] shrink-0 ${TASK_STATUS_META[t.status].badgeClass}`}>
                                {TASK_STATUS_META[t.status].label}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Pied de carte : livraison + actions */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-border/60">
                    <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                      {project.estimated_delivery ? (
                        <>
                          <Calendar className="h-4 w-4 text-primary" />
                          <span>
                            Livraison estimée :{" "}
                            <strong className="text-foreground">
                              {format(new Date(project.estimated_delivery), "d MMMM yyyy", { locale: fr })}
                            </strong>
                          </span>
                        </>
                      ) : (
                        <span>
                          Mis à jour le {format(new Date(project.updated_at), "d MMM yyyy", { locale: fr })}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {project.deliverable_url && (
                        <a href={project.deliverable_url} target="_blank" rel="noopener noreferrer">
                          <Button variant="outline" size="sm" className="gap-1.5 rounded-full">
                            <ExternalLink className="h-3.5 w-3.5" />
                            Voir l'aperçu / livrable
                          </Button>
                        </a>
                      )}
                      <a
                        href={`${site.whatsapp.split("?")[0]}?text=${encodeURIComponent(`Bonjour l'équipe LaboGraphie, je vous contacte au sujet de mon projet "${project.title}".`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button size="sm" className="gap-1.5 rounded-full bg-[#25D366] hover:bg-[#20bd5a] text-white">
                          <WhatsAppIcon className="h-3.5 w-3.5" />
                          Écrire à l'équipe
                        </Button>
                      </a>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="bg-card border-border">
          <CardContent className="text-center py-12 space-y-4">
            <FolderKanban className="h-12 w-12 text-muted-foreground mx-auto" />
            <div>
              <h3 className="font-semibold text-lg">Aucun projet en cours</h3>
              <p className="text-muted-foreground text-sm mt-1">
                Dès qu'un de vos devis est validé par l'équipe LaboGraphie, son suivi en temps réel apparaîtra ici.
              </p>
            </div>
            <Link to="/quote">
              <Button className="rounded-full">Estimer un projet</Button>
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
