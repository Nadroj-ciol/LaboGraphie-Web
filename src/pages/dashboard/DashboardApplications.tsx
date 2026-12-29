import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { JobApplication, useJobApplications, useUpdateJobApplication } from "@/hooks/useJobApplications";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";
import { LinkedInIcon, WhatsAppIcon } from "@/components/BrandIcons";
import { Building2, Download, ExternalLink, FileText, Loader2, Mail, Phone, Save, Search, UserPlus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";

// Préfixe posé par Career.tsx sur les CV envoyés vers le bucket privé
// 'job_cvs' (par opposition à un lien externe Drive/Dropbox saisi
// manuellement, ou à un ancien CV en base64 - legacy).
const STORAGE_CV_PREFIX = "storage://job_cvs/";

/** Affiche le lien de téléchargement d'un CV, quel que soit son format
 * (fichier stocké sur Supabase Storage, lien externe, ou base64 legacy). */
function CVLink({ cvLink }: { cvLink: string | null }) {
  const [signedUrl, setSignedUrl] = useState<string | null>(null);
  const [signError, setSignError] = useState<string | null>(null);

  const storagePath = cvLink?.startsWith(STORAGE_CV_PREFIX)
    ? cvLink.slice(STORAGE_CV_PREFIX.length)
    : null;

  useEffect(() => {
    if (!storagePath) return;
    let cancelled = false;

    supabase.storage
      .from("job_cvs")
      .createSignedUrl(storagePath, 60 * 10) // valide 10 minutes
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error || !data) {
          setSignError(error?.message ?? "URL de téléchargement indisponible");
          return;
        }
        setSignedUrl(data.signedUrl);
      });

    return () => {
      cancelled = true;
    };
  }, [storagePath]);

  if (!cvLink) {
    return <p className="text-sm text-muted-foreground italic">Aucun CV fourni</p>;
  }

  if (storagePath) {
    if (signError) {
      return <p className="text-sm text-destructive">{signError}</p>;
    }
    if (!signedUrl) {
      return (
        <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Préparation du lien...
        </span>
      );
    }
    return (
      <a href={signedUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-colors text-sm font-medium">
        <Download className="h-4 w-4" />
        Télécharger le CV
      </a>
    );
  }

  if (cvLink.startsWith("data:")) {
    return (
      <a href={cvLink} download="CV_Candidat" className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-colors text-sm font-medium">
        <Download className="h-4 w-4" />
        Télécharger le fichier joint
      </a>
    );
  }

  let isSafeExternalUrl = false;
  try {
    const parsed = new URL(cvLink);
    isSafeExternalUrl = parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    isSafeExternalUrl = false;
  }

  if (!isSafeExternalUrl) {
    return <p className="text-sm text-destructive">Lien CV invalide</p>;
  }

  return (
    <a href={cvLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-2 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-colors text-sm font-medium">
      <ExternalLink className="h-4 w-4" />
      Ouvrir le lien externe
    </a>
  );
}

const statusColors: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "secondary",
  reviewed: "outline",
  interviewed: "default",
  hired: "default",
  rejected: "destructive",
};

const DashboardApplications = () => {
  const { isAdmin, hasPermission } = useAuth();
  const canWrite = hasPermission("applications_write");
  const navigate = useNavigate();
  const { data: applications, isLoading } = useJobApplications();
  const updateApplication = useUpdateJobApplication();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [jobFilter, setJobFilter] = useState("all");
  const [selectedApp, setSelectedApp] = useState<JobApplication | null>(null);
  const [adminNotesDraft, setAdminNotesDraft] = useState("");

  useEffect(() => {
    setAdminNotesDraft(selectedApp?.admin_notes || "");
  }, [selectedApp]);

  const filteredApps = useMemo(() => {
    if (!applications) return [];
    return applications.filter(app => {
      const matchesSearch = app.full_name.toLowerCase().includes(searchQuery.toLowerCase()) || app.email.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === "all" || app.status === statusFilter;
      const matchesJob = jobFilter === "all" || app.job_title === jobFilter;
      return matchesSearch && matchesStatus && matchesJob;
    });
  }, [applications, searchQuery, statusFilter, jobFilter]);

  const uniqueJobs = useMemo(() => {
    if (!applications) return [];
    return Array.from(new Set(applications.map(a => a.job_title))).filter(Boolean);
  }, [applications]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending': return <Badge variant="secondary" className="bg-amber-100 text-amber-800 hover:bg-amber-100">En attente</Badge>;
      case 'reviewed': return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">Examinée</Badge>;
      case 'interviewed': return <Badge className="bg-purple-100 text-purple-800 hover:bg-purple-100 shadow-none border-none">En entretien</Badge>;
      case 'hired': return <Badge className="bg-green-100 text-green-800 hover:bg-green-100 shadow-none border-none">Recruté</Badge>;
      case 'rejected': return <Badge variant="destructive" className="bg-red-100 text-red-800 hover:bg-red-100 shadow-none border-none">Refusé</Badge>;
      default: return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-primary">Candidatures</h1>
          <p className="text-muted-foreground mt-1">Gérez et suivez les candidats à vos offres d'emploi</p>
        </div>
      </div>

      <Card className="bg-card border-0 shadow-[0_2px_10px_rgba(0,0,0,0.02)] rounded-2xl">
        <CardHeader className="border-b border-border bg-muted/30 rounded-t-2xl pb-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <CardTitle className="text-lg">
              Toutes les candidatures <span className="bg-primary/10 text-primary text-sm px-2 py-0.5 rounded-full ml-2">{filteredApps?.length || 0}</span>
            </CardTitle>
            
            <div className="flex flex-wrap gap-3">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Rechercher (nom, email)..."
                  className="pl-9 bg-card w-[250px]"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[150px] bg-card">
                  <SelectValue placeholder="Statut" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les statuts</SelectItem>
                  <SelectItem value="pending">En attente</SelectItem>
                  <SelectItem value="reviewed">Examinée</SelectItem>
                  <SelectItem value="interviewed">En entretien</SelectItem>
                  <SelectItem value="hired">Recruté</SelectItem>
                  <SelectItem value="rejected">Refusé</SelectItem>
                </SelectContent>
              </Select>
              
              <Select value={jobFilter} onValueChange={setJobFilter}>
                <SelectTrigger className="w-[200px] bg-card truncate">
                  <SelectValue placeholder="Poste" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les postes</SelectItem>
                  {uniqueJobs.map(job => (
                    <SelectItem key={job} value={job}>{job}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-muted/50">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead className="font-semibold text-muted-foreground py-4 px-6">Candidat</TableHead>
                <TableHead className="font-semibold text-muted-foreground py-4">Poste</TableHead>
                <TableHead className="font-semibold text-muted-foreground py-4">Reçu le</TableHead>
                <TableHead className="font-semibold text-muted-foreground py-4">Statut</TableHead>
                <TableHead className="font-semibold text-muted-foreground py-4 text-right px-6">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredApps.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                    Aucune candidature ne correspond à vos critères.
                  </TableCell>
                </TableRow>
              ) : (
                filteredApps.map((app) => (
                  <TableRow key={app.id} className="border-border hover:bg-muted/50 cursor-pointer transition-colors" onClick={() => setSelectedApp(app)}>
                    <TableCell className="px-6 py-4">
                      <div className="font-medium text-foreground">{app.full_name}</div>
                      <div className="text-sm text-muted-foreground">{app.email}</div>
                    </TableCell>
                    <TableCell className="font-medium text-muted-foreground">{app.job_title}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      Il y a {formatDistanceToNow(new Date(app.created_at), { locale: fr })}
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(app.status)}
                    </TableCell>
                    <TableCell className="text-right px-6">
                      <Button variant="ghost" size="sm" className="text-primary hover:text-primary hover:bg-primary/10">
                        Voir détails
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Sheet open={!!selectedApp} onOpenChange={(open) => !open && setSelectedApp(null)}>
        <SheetContent className="sm:max-w-xl overflow-y-auto w-full bg-card">
          {selectedApp && (
            <>
              <SheetHeader className="mb-6 border-b pb-6">
                <SheetTitle className="text-2xl font-bold flex items-center justify-between">
                  {selectedApp.full_name}
                </SheetTitle>
                <SheetDescription className="text-base text-primary font-medium mt-1">
                  Candidat(e) pour le poste : {selectedApp.job_title}
                </SheetDescription>
                
                <div className="mt-4 flex items-center justify-between bg-muted p-4 rounded-xl gap-3">
                  <span className="text-sm font-medium text-muted-foreground">
                    {canWrite ? "Changer le statut :" : "Statut (lecture seule) :"}
                  </span>
                  {canWrite ? (
                    <Select
                      value={selectedApp.status}
                      onValueChange={(value) => {
                        updateApplication.mutate({ id: selectedApp.id, status: value });
                        setSelectedApp({ ...selectedApp, status: value });
                      }}
                    >
                      <SelectTrigger className="w-[180px] bg-card font-medium">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">En attente</SelectItem>
                        <SelectItem value="reviewed">Examinée</SelectItem>
                        <SelectItem value="interviewed">Entretien prévu</SelectItem>
                        <SelectItem value="hired">Recruté(e)</SelectItem>
                        <SelectItem value="rejected">Refusé(e)</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    getStatusBadge(selectedApp.status)
                  )}
                </div>

                {selectedApp.status === "hired" && isAdmin && (
                  <div className="mt-3 p-4 rounded-xl bg-green-500/10 border border-green-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-sm text-foreground">
                      <strong>Candidat(e) retenu(e) !</strong> Vous pouvez lui attribuer un accès membre d'équipe dès qu'un compte est inscrit avec cet email.
                    </div>
                    <Button
                      size="sm"
                      className="gap-1.5 flex-shrink-0"
                      onClick={() => {
                        const params = new URLSearchParams({
                          promoteEmail: selectedApp.email,
                          jobTitle: selectedApp.job_title,
                          applicationId: selectedApp.id,
                        });
                        setSelectedApp(null);
                        navigate(`/dashboard/team?${params.toString()}`);
                      }}
                    >
                      <UserPlus className="h-4 w-4" />
                      Intégrer à l'équipe
                    </Button>
                  </div>
                )}
              </SheetHeader>

              <div className="space-y-8">
                {/* Contact Info */}
                <div>
                  <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4">Coordonnées</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex items-center gap-3 bg-muted/50 p-3 rounded-xl border border-border">
                      <Mail className="h-5 w-5 text-primary" />
                      <div>
                        <p className="text-xs text-muted-foreground">Email</p>
                        <a href={`mailto:${selectedApp.email}`} className="text-sm font-medium hover:underline">{selectedApp.email}</a>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 bg-muted/50 p-3 rounded-xl border border-border">
                      <Phone className="h-5 w-5 text-primary" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-muted-foreground">Téléphone</p>
                        <a href={`tel:${selectedApp.phone}`} className="text-sm font-medium hover:underline">{selectedApp.phone}</a>
                      </div>
                      <a
                        href={`https://wa.me/${selectedApp.phone.replace(/[^\d]/g, "")}?text=${encodeURIComponent(`Bonjour ${selectedApp.full_name}, nous revenons vers vous suite à votre candidature chez LaboGraphie pour le poste ${selectedApp.job_title}.`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-full bg-[#25D366]/10 text-[#25D366] hover:bg-[#25D366] hover:text-white transition-colors"
                        title="Contacter sur WhatsApp"
                        aria-label="Contacter le candidat sur WhatsApp"
                      >
                        <WhatsAppIcon className="h-4 w-4" />
                      </a>
                    </div>
                  </div>
                </div>

                {/* Pro Info */}
                {(selectedApp.current_company || selectedApp.linkedin_url) && (
                  <div>
                    <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4">Profil Professionnel</h3>
                    <div className="space-y-3">
                      {selectedApp.current_company && (
                        <div className="flex items-center gap-3 text-sm">
                          <Building2 className="h-4 w-4 text-muted-foreground" />
                          <span className="font-medium text-muted-foreground">Entreprise actuelle :</span>
                          <span>{selectedApp.current_company}</span>
                        </div>
                      )}
                      {selectedApp.linkedin_url && (
                        <div className="flex items-center gap-3 text-sm">
                          <LinkedInIcon className="h-4 w-4 text-[#0A66C2]" />
                          <span className="font-medium text-muted-foreground">LinkedIn :</span>
                          <a href={selectedApp.linkedin_url.startsWith('http') ? selectedApp.linkedin_url : `https://${selectedApp.linkedin_url}`} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline truncate max-w-[300px]">
                            {selectedApp.linkedin_url}
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Note / Cover Letter */}
                <div>
                  <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4">Note / Motivation</h3>
                  <div className="bg-primary/5 border border-primary/10 rounded-xl p-5">
                    {selectedApp.note ? (
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">{selectedApp.note}</p>
                    ) : (
                      <p className="text-sm text-muted-foreground italic">Aucune note fournie par le candidat.</p>
                    )}
                  </div>
                </div>

                {/* CV */}
                <div>
                  <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
                    <FileText className="h-4 w-4" /> Curriculum Vitae (CV)
                  </h3>
                  <div className="bg-muted border border-border rounded-xl p-6 flex flex-col items-center justify-center text-center">
                    <CVLink cvLink={selectedApp.cv_link} />
                  </div>
                </div>

                {/* Notes internes RH / Équipe */}
                <div>
                  <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-3">
                    Notes internes (non visibles par le candidat)
                  </h3>
                  <Textarea
                    rows={3}
                    disabled={!canWrite}
                    placeholder={canWrite ? "Ajouter un compte-rendu d'entretien ou une appréciation..." : "Aucune note interne."}
                    value={adminNotesDraft}
                    onChange={(e) => setAdminNotesDraft(e.target.value)}
                  />
                  {canWrite && (
                    <Button
                      size="sm"
                      className="mt-2 gap-1.5"
                      disabled={updateApplication.isPending}
                      onClick={() => {
                        updateApplication.mutate({
                          id: selectedApp.id,
                          admin_notes: adminNotesDraft.trim() || null,
                        });
                        setSelectedApp({ ...selectedApp, admin_notes: adminNotesDraft.trim() || null });
                      }}
                    >
                      <Save className="h-3.5 w-3.5" />
                      Enregistrer la note
                    </Button>
                  )}
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default DashboardApplications;
