import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/hooks/useAuth";
import {
  ManagedUser,
  useDeleteUserAccount,
  useManagedUsers,
  useSetUserAccess,
} from "@/hooks/useTeamManagement";
import {
  AppRole,
  countActivePermissions,
  DEFAULT_TEAM_PERMISSIONS,
  PERMISSION_DEFINITIONS,
  PermissionKey,
  TEAM_PERMISSION_PRESETS,
  UserPermissions,
} from "@/lib/permissions";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { WhatsAppIcon } from "@/components/BrandIcons";
import {
  Ban,
  CheckCircle2,
  Copy,
  Crown,
  Loader2,
  Search,
  Settings2,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";

const ROLE_LABELS: Record<AppRole, string> = {
  admin: "Administrateur (CA)",
  moderator: "Membre d'équipe",
  user: "Client / Candidat",
};

const isUserSuspended = (u: ManagedUser) =>
  Boolean(u.suspended_until && new Date(u.suspended_until).getTime() > Date.now());

function getInitials(name?: string | null, email?: string | null): string {
  const src = (name || email || "?").trim();
  const parts = src.split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export default function DashboardTeam() {
  const { user: currentUser, isAdmin } = useAuth();
  const { data: users = [], isLoading, error } = useManagedUsers();
  const setUserAccess = useSetUserAccess();
  const deleteUserAccount = useDeleteUserAccount();

  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");

  // Modale d'invitation rapide d'un membre (Brinda, Mélanie, futur collaborateur)
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteRoleLabel, setInviteRoleLabel] = useState("Membre d'équipe");

  // Sheet d'édition d'un utilisateur
  const [selectedUser, setSelectedUser] = useState<ManagedUser | null>(null);
  const [editRole, setEditRole] = useState<AppRole>("user");
  const [editJobTitle, setEditJobTitle] = useState("");
  const [editPermissions, setEditPermissions] = useState<UserPermissions>({});
  const [editSuspendedUntil, setEditSuspendedUntil] = useState<string>("");
  const [editSuspensionReason, setEditSuspensionReason] = useState<string>("");
  const [pendingAppId, setPendingAppId] = useState<string | null>(null);

  const groupedPermissions = useMemo(() => {
    const groups = new Map<string, typeof PERMISSION_DEFINITIONS>();
    for (const def of PERMISSION_DEFINITIONS) {
      const list = groups.get(def.group) || [];
      list.push(def);
      groups.set(def.group, list);
    }
    return Array.from(groups.entries());
  }, []);

  const openEditor = (
    u: ManagedUser,
    preset?: { role?: AppRole; jobTitle?: string; applicationId?: string | null },
  ) => {
    setSelectedUser(u);
    const nextRole = preset?.role ?? u.role;
    setEditRole(nextRole);
    setEditJobTitle(preset?.jobTitle ?? u.job_title ?? "");
    const existingPerms = u.permissions && Object.keys(u.permissions).length > 0
      ? u.permissions
      : nextRole === "moderator"
        ? { ...DEFAULT_TEAM_PERMISSIONS }
        : {};
    setEditPermissions(existingPerms);
    setEditSuspendedUntil(
      u.suspended_until && new Date(u.suspended_until).getTime() > Date.now()
        ? u.suspended_until.slice(0, 16)
        : "",
    );
    setEditSuspensionReason(u.suspension_reason ?? "");
    setPendingAppId(preset?.applicationId ?? u.hired_from_application_id ?? null);
  };

  // Deep-link depuis le module Recrutement ("Intégrer à l'équipe")
  useEffect(() => {
    const promoteEmail = searchParams.get("promoteEmail");
    if (!promoteEmail || users.length === 0) return;

    const match = users.find(
      (u) => u.email?.toLowerCase() === promoteEmail.toLowerCase(),
    );
    if (match) {
      openEditor(match, {
        role: match.role === "admin" ? "admin" : "moderator",
        jobTitle: searchParams.get("jobTitle") || match.job_title || "",
        applicationId: searchParams.get("applicationId"),
      });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, users, setSearchParams]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const q = search.toLowerCase();
      const matchesSearch =
        !q ||
        (u.full_name || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.job_title || "").toLowerCase().includes(q);
      const matchesRole =
        roleFilter === "all" ||
        (roleFilter === "suspended" ? isUserSuspended(u) : u.role === roleFilter);
      return matchesSearch && matchesRole;
    });
  }, [users, search, roleFilter]);

  const stats = useMemo(() => ({
    total: users.length,
    admins: users.filter((u) => u.role === "admin").length,
    team: users.filter((u) => u.role === "moderator").length,
    suspended: users.filter(isUserSuspended).length,
  }), [users]);

  const applySuspensionPreset = (days: number) => {
    const target = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    setEditSuspendedUntil(target.toISOString().slice(0, 16));
  };

  const handleTogglePermission = (key: PermissionKey, checked: boolean) => {
    const WRITE_TO_READ: Partial<Record<PermissionKey, PermissionKey>> = {
      quotes_write: "quotes_read",
      inquiries_write: "inquiries_read",
      projects_write: "projects_read",
      tasks_write: "tasks_read",
      careers_write: "careers_read",
      applications_write: "applications_read",
    };
    const READ_TO_WRITE: Partial<Record<PermissionKey, PermissionKey>> = {
      quotes_read: "quotes_write",
      inquiries_read: "inquiries_write",
      projects_read: "projects_write",
      tasks_read: "tasks_write",
      careers_read: "careers_write",
      applications_read: "applications_write",
    };

    setEditPermissions((prev) => {
      const next: UserPermissions = { ...prev, [key]: checked };
      // Activer l'écriture active automatiquement la lecture correspondante
      if (checked && WRITE_TO_READ[key]) {
        next[WRITE_TO_READ[key]!] = true;
      }
      // Désactiver la lecture désactive automatiquement l'écriture correspondante
      if (!checked && READ_TO_WRITE[key]) {
        next[READ_TO_WRITE[key]!] = false;
      }
      return next;
    });
  };

  const handleSave = async () => {
    if (!selectedUser) return;
    const suspendedIso = editSuspendedUntil ? new Date(editSuspendedUntil).toISOString() : null;

    await setUserAccess.mutateAsync({
      targetUserId: selectedUser.user_id,
      role: editRole,
      permissions: editRole === "moderator" ? editPermissions : {},
      jobTitle: editJobTitle.trim() || null,
      suspendedUntil: suspendedIso,
      suspensionReason: suspendedIso ? editSuspensionReason.trim() || null : null,
      hiredFromApplicationId: pendingAppId,
    });
    setSelectedUser(null);
  };

  const signupUrl = `${typeof window !== "undefined" ? window.location.origin : "https://labographie-web.vercel.app"}/fr/auth`;
  const inviteMessage = `Bonjour${inviteName.trim() ? ` ${inviteName.trim()}` : ""} ! Crée ton compte sur la plateforme LaboGraphie ici : ${signupUrl} - dès que c'est fait, j'active tes accès ${inviteRoleLabel} sur le tableau de bord.`;

  if (!isAdmin) return null;

  const isEditingSelf = selectedUser?.user_id === currentUser?.id;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary flex items-center gap-2">
            <ShieldCheck className="h-8 w-8" />
            Équipe & Rôles
          </h1>
          <p className="text-muted-foreground mt-1">
            Pilotez les accès du conseil d'administration, les permissions sur mesure des membres d'équipe et les suspensions temporaires.
          </p>
        </div>

        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogTrigger asChild>
            <Button className="rounded-full gap-2">
              <UserPlus className="h-4 w-4" />
              Inviter un membre
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Inviter un membre de l'équipe</DialogTitle>
              <DialogDescription>
                Envoyez ce lien d'inscription à un membre (ex. Brinda, Mélanie). Dès que son compte est créé, il apparaît automatiquement dans cette liste pour lui attribuer son rôle en 1 clic.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-2">
              <div className="space-y-1.5">
                <Label>Prénom du collaborateur (optionnel)</Label>
                <Input
                  placeholder="Ex. Brinda, Mélanie..."
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Rôle prévu</Label>
                <Select value={inviteRoleLabel} onValueChange={setInviteRoleLabel}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Administrateur (CTO / CA)">Administrateur (CTO / CA)</SelectItem>
                    <SelectItem value="Membre d'équipe">Membre d'équipe (accès restreint)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="p-3 rounded-xl bg-muted/60 border border-border text-xs text-muted-foreground leading-relaxed">
                {inviteMessage}
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 gap-2"
                  onClick={() => {
                    navigator.clipboard.writeText(inviteMessage);
                    toast.success("Message d'invitation copié !");
                  }}
                >
                  <Copy className="h-4 w-4" />
                  Copier le message
                </Button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(inviteMessage)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1"
                >
                  <Button type="button" className="w-full gap-2 bg-[#25D366] hover:bg-[#20bd5a] text-white">
                    <WhatsAppIcon className="h-4 w-4" />
                    WhatsApp
                  </Button>
                </a>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* KPIs cliquables comme filtres rapides */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <button type="button" onClick={() => setRoleFilter("all")} className="text-left">
          <Card className={`bg-card transition-colors ${roleFilter === "all" ? "border-primary" : "border-border hover:border-primary/40"}`}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Comptes inscrits</CardTitle>
            </CardHeader>
            <CardContent><div className="text-2xl font-bold">{stats.total}</div></CardContent>
          </Card>
        </button>
        <button type="button" onClick={() => setRoleFilter("admin")} className="text-left">
          <Card className={`bg-card transition-colors ${roleFilter === "admin" ? "border-primary" : "border-border hover:border-primary/40"}`}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Administrateurs</CardTitle>
            </CardHeader>
            <CardContent><div className="text-2xl font-bold text-primary">{stats.admins}</div></CardContent>
          </Card>
        </button>
        <button type="button" onClick={() => setRoleFilter("moderator")} className="text-left">
          <Card className={`bg-card transition-colors ${roleFilter === "moderator" ? "border-primary" : "border-border hover:border-primary/40"}`}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Membres d'équipe</CardTitle>
            </CardHeader>
            <CardContent><div className="text-2xl font-bold text-secondary">{stats.team}</div></CardContent>
          </Card>
        </button>
        <button type="button" onClick={() => setRoleFilter("suspended")} className="text-left">
          <Card className={`bg-card transition-colors ${roleFilter === "suspended" ? "border-destructive" : "border-border hover:border-destructive/40"}`}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Suspendus</CardTitle>
            </CardHeader>
            <CardContent><div className="text-2xl font-bold text-destructive">{stats.suspended}</div></CardContent>
          </Card>
        </button>
      </div>

      {error && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardContent className="pt-6 text-sm text-destructive space-y-1">
            <p className="font-semibold">Impossible de charger la liste des comptes :</p>
            <p className="font-mono text-xs">{error instanceof Error ? error.message : String(error)}</p>
          </CardContent>
        </Card>
      )}

      {/* Filtres */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Rechercher par nom, email ou poste..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
            aria-label="Rechercher un compte"
          />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-full sm:w-52" aria-label="Filtrer par rôle">
            <SelectValue placeholder="Filtrer par rôle" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les comptes</SelectItem>
            <SelectItem value="admin">Administrateurs (CA)</SelectItem>
            <SelectItem value="moderator">Membres d'équipe</SelectItem>
            <SelectItem value="user">Clients / Candidats</SelectItem>
            <SelectItem value="suspended">Comptes suspendus</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Tableau des comptes */}
      <Card className="bg-card border-border">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              Aucun compte trouvé pour ce filtre.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Utilisateur</TableHead>
                    <TableHead>Poste</TableHead>
                    <TableHead>Rôle & Accès</TableHead>
                    <TableHead>Statut</TableHead>
                    <TableHead>Inscrit le</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((u) => {
                    const suspended = isUserSuspended(u);
                    const isSelf = u.user_id === currentUser?.id;
                    const activePermCount = countActivePermissions(u.permissions);

                    return (
                      <TableRow key={u.user_id} className="hover:bg-muted/30">
                        <TableCell>
                          <div className="flex items-center gap-3">
                            {u.avatar_url ? (
                              <img
                                src={u.avatar_url}
                                alt={u.full_name || u.email || "Avatar"}
                                className="h-9 w-9 rounded-full object-cover border border-border"
                              />
                            ) : (
                              <div
                                className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold ${
                                  u.role === "admin"
                                    ? "bg-primary/15 text-primary"
                                    : u.role === "moderator"
                                      ? "bg-secondary/15 text-secondary"
                                      : "bg-muted text-muted-foreground"
                                }`}
                              >
                                {getInitials(u.full_name, u.email)}
                              </div>
                            )}
                            <div>
                              <div className="font-medium text-foreground flex items-center gap-1.5">
                                <span>{u.full_name || "Sans nom"}</span>
                                {isSelf && <span className="text-xs text-muted-foreground">(vous)</span>}
                                {u.hired_from_application_id && (
                                  <Badge variant="outline" className="text-[10px] py-0 px-1.5 border-green-600/40 text-green-600">
                                    Recruté
                                  </Badge>
                                )}
                              </div>
                              <div className="text-xs text-muted-foreground">{u.email}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {u.job_title || "-"}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col items-start gap-1">
                            {u.role === "admin" ? (
                              <Badge className="gap-1 bg-primary text-primary-foreground">
                                <Crown className="h-3 w-3" /> {ROLE_LABELS.admin}
                              </Badge>
                            ) : u.role === "moderator" ? (
                              <Badge variant="secondary" className="gap-1">
                                <Shield className="h-3 w-3" /> {ROLE_LABELS.moderator}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="gap-1">
                                <User className="h-3 w-3" /> {ROLE_LABELS.user}
                              </Badge>
                            )}
                            {u.role === "moderator" && (
                              <span className="text-[11px] text-muted-foreground">
                                {activePermCount}/{PERMISSION_DEFINITIONS.length} permissions actives
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {suspended ? (
                            <Badge variant="destructive" className="gap-1">
                              <Ban className="h-3 w-3" />
                              Suspendu ({format(new Date(u.suspended_until!), "d MMM", { locale: fr })})
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="gap-1 text-green-600 border-green-600/30">
                              <CheckCircle2 className="h-3 w-3" /> Actif
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {format(new Date(u.created_at), "d MMM yyyy", { locale: fr })}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openEditor(u)}
                              className="gap-1.5"
                            >
                              <Settings2 className="h-3.5 w-3.5" />
                              Gérer
                            </Button>

                            {!isSelf && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                    aria-label={`Supprimer le compte ${u.full_name || u.email || "cet utilisateur"}`}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Supprimer ce compte définitivement ?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Le compte de <strong>{u.full_name || u.email}</strong> sera supprimé de l'authentification Supabase. Cette action est irréversible.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Annuler</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => deleteUserAccount.mutate(u.user_id)}
                                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    >
                                      Supprimer
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tiroir d'édition des accès & suspension */}
      <Sheet open={!!selectedUser} onOpenChange={(open) => !open && setSelectedUser(null)}>
        <SheetContent className="sm:max-w-lg overflow-y-auto">
          {selectedUser && (
            <>
              <SheetHeader>
                <SheetTitle>{selectedUser.full_name || selectedUser.email}</SheetTitle>
                <SheetDescription>{selectedUser.email}</SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-6">
                {/* Rôle & Poste */}
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Rôle dans le système</Label>
                    <Select
                      value={editRole}
                      disabled={isEditingSelf}
                      onValueChange={(val) => {
                        const r = val as AppRole;
                        setEditRole(r);
                        if (r === "moderator" && Object.keys(editPermissions).length === 0) {
                          setEditPermissions({ ...DEFAULT_TEAM_PERMISSIONS });
                        }
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="admin">Administrateur (Conseil d'administration - accès total)</SelectItem>
                        <SelectItem value="moderator">Membre d'équipe (permissions personnalisées)</SelectItem>
                        <SelectItem value="user">Client / Candidat (espace personnel uniquement)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Intitulé du poste (interne)</Label>
                    <Input
                      placeholder="Ex. CTO, Développeuse Full-Stack..."
                      value={editJobTitle}
                      onChange={(e) => setEditJobTitle(e.target.value)}
                    />
                  </div>
                </div>

                {/* Matrice de permissions par groupe + préréglages métier */}
                {editRole === "moderator" && (
                  <div className="space-y-4 border-t pt-4">
                    <div className="space-y-2">
                      <h4 className="font-semibold text-sm flex items-center gap-1.5">
                        <Sparkles className="h-4 w-4 text-primary" />
                        Préréglages métier en 1 clic
                      </h4>
                      <div className="grid grid-cols-2 gap-2">
                        {TEAM_PERMISSION_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setEditPermissions({ ...preset.permissions })}
                            className="p-2.5 rounded-xl border border-border bg-muted/40 hover:border-primary/50 hover:bg-primary/5 text-left transition-colors"
                          >
                            <div className="text-xs font-semibold text-foreground">{preset.label}</div>
                            <div className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                              {preset.description}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
                      {groupedPermissions.map(([groupName, defs]) => (
                        <div key={groupName} className="space-y-2">
                          <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-1">
                            {groupName}
                          </p>
                          {defs.map((perm) => (
                            <div
                              key={perm.key}
                              className="flex items-center justify-between gap-4 p-3 rounded-xl bg-muted/40 border border-border/50"
                            >
                              <div>
                                <div className="text-sm font-medium">{perm.label}</div>
                                <div className="text-xs text-muted-foreground">{perm.description}</div>
                              </div>
                              <Switch
                                aria-label={perm.label}
                                checked={Boolean(editPermissions[perm.key])}
                                onCheckedChange={(checked) => handleTogglePermission(perm.key, checked)}
                              />
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Suspension temporaire */}
                {!isEditingSelf && (
                  <div className="space-y-3 border-t pt-4">
                    <h4 className="font-semibold text-sm flex items-center gap-2 text-destructive">
                      <Ban className="h-4 w-4" />
                      Suspension temporaire du compte
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => applySuspensionPreset(1)}>
                        24 heures
                      </Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => applySuspensionPreset(7)}>
                        7 jours
                      </Button>
                      <Button type="button" variant="outline" size="sm" onClick={() => applySuspensionPreset(30)}>
                        30 jours
                      </Button>
                      {editSuspendedUntil && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setEditSuspendedUntil("");
                            setEditSuspensionReason("");
                          }}
                          className="gap-1"
                        >
                          <UserCheck className="h-3.5 w-3.5" /> Réactiver
                        </Button>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label>Suspendu jusqu'au (laisser vide si actif)</Label>
                      <Input
                        type="datetime-local"
                        value={editSuspendedUntil}
                        onChange={(e) => setEditSuspendedUntil(e.target.value)}
                      />
                    </div>

                    {editSuspendedUntil && (
                      <div className="space-y-2">
                        <Label>Motif de la suspension (visible par l'utilisateur)</Label>
                        <Input
                          placeholder="Ex. Pause temporaire d'accès, vérification en cours..."
                          value={editSuspensionReason}
                          onChange={(e) => setEditSuspensionReason(e.target.value)}
                        />
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-4 border-t flex gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setSelectedUser(null)}
                  >
                    Annuler
                  </Button>
                  <Button
                    type="button"
                    className="flex-1"
                    disabled={setUserAccess.isPending}
                    onClick={handleSave}
                  >
                    {setUserAccess.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : null}
                    Enregistrer
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
