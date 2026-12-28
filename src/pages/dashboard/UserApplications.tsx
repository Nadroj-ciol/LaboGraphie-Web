import { LocalizedLink as Link } from "@/components/LocalizedLink";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/useAuth";
import { useUserJobApplications } from "@/hooks/useJobApplications";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { Briefcase, CheckCircle2, Clock, FileCheck2, Plus, XCircle } from "lucide-react";

const STATUS_STEPS = [
  { key: "pending", label: "Reçue" },
  { key: "reviewed", label: "Examinée" },
  { key: "interviewed", label: "Entretien" },
  { key: "hired", label: "Retenue" },
];

const getStatusBadge = (status: string) => {
  switch (status) {
    case "pending":
      return <Badge variant="secondary">Reçue - En attente</Badge>;
    case "reviewed":
      return <Badge className="bg-blue-600 text-white">Examinée</Badge>;
    case "interviewed":
      return <Badge className="bg-purple-600 text-white">Entretien programmé</Badge>;
    case "hired":
      return <Badge className="bg-green-600 text-white">Candidature retenue</Badge>;
    case "rejected":
      return <Badge variant="destructive">Non retenue</Badge>;
    default:
      return <Badge variant="outline">{status}</Badge>;
  }
};

export default function UserApplications() {
  const { user } = useAuth();
  const { data: applications = [], isLoading } = useUserJobApplications(user?.id, user?.email);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary">Mes candidatures</h1>
          <p className="text-muted-foreground mt-1">
            Suivez l'avancement de vos candidatures au sein de LaboGraphie
          </p>
        </div>
        <Link to="/career">
          <Button className="rounded-full">
            <Plus className="w-4 h-4 mr-2" />
            Voir les offres
          </Button>
        </Link>
      </div>

      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileCheck2 className="h-5 w-5" />
            Historique de vos candidatures
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-12">
              <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4" />
              <p className="text-muted-foreground">Chargement de vos candidatures...</p>
            </div>
          ) : applications.length > 0 ? (
            <div className="space-y-4">
              {applications.map((app) => {
                const currentStepIndex = STATUS_STEPS.findIndex((s) => s.key === app.status);
                const isRejected = app.status === "rejected";

                return (
                  <div
                    key={app.id}
                    className="border border-border rounded-xl p-5 bg-muted/40 space-y-4"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <Briefcase className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-primary">{app.job_title}</h3>
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Clock className="h-3.5 w-3.5" />
                            Envoyée le {format(new Date(app.created_at), "d MMMM yyyy", { locale: fr })}
                          </p>
                        </div>
                      </div>
                      <div>{getStatusBadge(app.status)}</div>
                    </div>

                    {/* Barre d'étapes visuelle */}
                    {isRejected ? (
                      <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 px-4 py-2.5 rounded-lg">
                        <XCircle className="h-4 w-4 flex-shrink-0" />
                        <span>
                          Votre candidature n'a pas été retenue pour cette étape. Merci pour votre intérêt envers LaboGraphie.
                        </span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-4 gap-2 pt-2">
                        {STATUS_STEPS.map((step, idx) => {
                          const completed = currentStepIndex >= idx;
                          return (
                            <div key={step.key} className="space-y-1.5">
                              <div
                                className={`h-1.5 rounded-full transition-colors ${
                                  completed ? "bg-primary" : "bg-border"
                                }`}
                              />
                              <div className="flex items-center gap-1 text-xs">
                                {completed && <CheckCircle2 className="h-3.5 w-3.5 text-primary flex-shrink-0" />}
                                <span className={completed ? "font-medium text-foreground" : "text-muted-foreground"}>
                                  {step.label}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {app.note && (
                      <p className="text-sm text-muted-foreground border-t border-border/60 pt-3">
                        <span className="font-medium text-foreground">Votre message : </span>
                        {app.note}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-12 space-y-4">
              <FileCheck2 className="h-12 w-12 text-muted-foreground mx-auto" />
              <div>
                <h3 className="font-semibold text-lg">Aucune candidature enregistrée</h3>
                <p className="text-muted-foreground text-sm mt-1">
                  Découvrez nos offres d'emploi ou envoyez une candidature spontanée.
                </p>
              </div>
              <Link to="/career">
                <Button className="rounded-full">Explorer nos offres</Button>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
