import { AvatarUpload } from "@/components/dashboard/AvatarUpload";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { useUserProfile } from "@/hooks/useUserProfile";
import { supabase } from "@/integrations/supabase/client";
import { logActivity } from "@/lib/activityLogger";
import { PERMISSION_DEFINITIONS } from "@/lib/permissions";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  AlertCircle,
  Briefcase,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  RotateCcw,
  Save,
  Shield,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

export default function DashboardProfile() {
  const { user, role, isAdmin, isTeamMember, hasPermission, updatePassword } = useAuth();
  const { data: profile, isLoading: profileLoading } = useUserProfile(user?.id);
  const queryClient = useQueryClient();

  // États du formulaire profil
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  // États du formulaire mot de passe (inline)
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  const initialValues = useMemo(
    () => ({
      fullName: profile?.full_name || user?.user_metadata?.full_name || "",
      phone: profile?.phone || user?.user_metadata?.phone || "",
      jobTitle: profile?.job_title || "",
      avatarUrl: profile?.avatar_url || user?.user_metadata?.avatar_url || null,
    }),
    [profile, user],
  );

  useEffect(() => {
    setFullName(initialValues.fullName);
    setPhone(initialValues.phone);
    setJobTitle(initialValues.jobTitle);
    setAvatarUrl(initialValues.avatarUrl);
  }, [initialValues]);

  // Validation temps réel
  const fieldErrors = useMemo(() => {
    const errs: { fullName?: string; phone?: string } = {};
    if (touched.fullName && fullName.trim().length < 2) {
      errs.fullName = "Le nom complet doit contenir au moins 2 caractères.";
    }
    const cleanPhone = phone.replace(/[^\d+]/g, "");
    if (touched.phone && phone.trim() && cleanPhone.length < 7) {
      errs.phone = "Veuillez saisir un numéro de téléphone valide (7 chiffres min.).";
    }
    return errs;
  }, [fullName, phone, touched]);

  const isDirty =
    fullName.trim() !== initialValues.fullName.trim() ||
    phone.trim() !== initialValues.phone.trim() ||
    (isTeamMember && jobTitle.trim() !== initialValues.jobTitle.trim());

  const hasProfileErrors = Boolean(fieldErrors.fullName || fieldErrors.phone);

  // Score de complétude auto-calculé
  const completion = useMemo(() => {
    const items = [
      { label: "Photo de profil", done: Boolean(avatarUrl) },
      { label: "Nom complet", done: fullName.trim().length >= 2 },
      { label: "Téléphone", done: phone.replace(/[^\d+]/g, "").length >= 7 },
      ...(isTeamMember ? [{ label: "Intitulé de poste", done: jobTitle.trim().length >= 2 }] : []),
    ];
    const doneCount = items.filter((i) => i.done).length;
    const pct = Math.round((doneCount / items.length) * 100);
    const nextMissing = items.find((i) => !i.done)?.label || null;
    return { pct, doneCount, total: items.length, nextMissing };
  }, [avatarUrl, fullName, phone, jobTitle, isTeamMember]);

  // Force du nouveau mot de passe (auto-calculée)
  const passwordStrength = useMemo(() => {
    const checks = {
      length: newPassword.length >= 6,
      strongLength: newPassword.length >= 8,
      hasUpper: /[A-Z]/.test(newPassword),
      hasNumber: /\d/.test(newPassword),
      hasSpecial: /[^A-Za-z0-9]/.test(newPassword),
    };
    const score =
      (checks.length ? 1 : 0) +
      (checks.strongLength ? 1 : 0) +
      (checks.hasUpper ? 1 : 0) +
      (checks.hasNumber ? 1 : 0) +
      (checks.hasSpecial ? 1 : 0);

    if (!newPassword) return { pct: 0, label: "", barClass: "bg-muted", checks };
    if (score <= 2) return { pct: 33, label: "Faible", barClass: "bg-red-500", checks };
    if (score <= 3) return { pct: 66, label: "Moyen", barClass: "bg-amber-500", checks };
    return { pct: 100, label: "Fort", barClass: "bg-emerald-500", checks };
  }, [newPassword]);

  const activePermissions = useMemo(
    () => PERMISSION_DEFINITIONS.filter((def) => hasPermission(def.key)),
    [hasPermission],
  );

  if (!user) return null;

  const userNameDisplay = fullName.trim() || user.email?.split("@")[0] || "Utilisateur";
  const createdAt = user.created_at
    ? format(new Date(user.created_at), "d MMMM yyyy", { locale: fr })
    : "Non renseigné";

  const invalidateAllProfileCaches = () => {
    queryClient.invalidateQueries({ queryKey: ["user_profile", user.id] });
    queryClient.invalidateQueries({ queryKey: ["team-directory"] });
    queryClient.invalidateQueries({ queryKey: ["admin-managed-users"] });
  };

  const handleAvatarUpload = async (url: string) => {
    setAvatarUrl(url);
    try {
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_url: url })
        .eq("user_id", user.id);

      if (error) throw error;

      await supabase.auth.updateUser({
        data: { avatar_url: url },
      });

      invalidateAllProfileCaches();
      void logActivity({
        action: "avatar_update",
        entityType: "profile",
        entityId: user.id,
        entityLabel: userNameDisplay,
        severity: "success",
      });
      toast.success("Photo de profil mise à jour avec succès.");
    } catch (error) {
      toast.error(
        "Impossible d'enregistrer l'image : " + (error instanceof Error ? error.message : String(error)),
      );
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ fullName: true, phone: true });

    if (fullName.trim().length < 2) {
      toast.error("Veuillez renseigner un nom complet valide.");
      return;
    }
    const cleanPhone = phone.replace(/[^\d+]/g, "");
    if (phone.trim() && cleanPhone.length < 7) {
      toast.error("Veuillez renseigner un numéro de téléphone valide.");
      return;
    }

    try {
      setIsSaving(true);

      const updates: Record<string, string | null> = {
        full_name: fullName.trim(),
        phone: phone.trim() || null,
      };
      if (isTeamMember) {
        updates.job_title = jobTitle.trim() || null;
      }

      const { error } = await supabase
        .from("profiles")
        .update(updates as never)
        .eq("user_id", user.id);

      if (error) throw error;

      await supabase.auth.updateUser({
        data: { full_name: fullName.trim(), phone: phone.trim() },
      });

      invalidateAllProfileCaches();
      setTouched({});
      void logActivity({
        action: "profile_update",
        entityType: "profile",
        entityId: user.id,
        entityLabel: fullName.trim(),
        severity: "success",
        details: { phone: phone.trim() || null, job_title: isTeamMember ? jobTitle.trim() || null : undefined },
      });
      toast.success("Votre profil a été mis à jour partout sur la plateforme.");
    } catch (error) {
      toast.error(
        "Erreur de sauvegarde : " + (error instanceof Error ? error.message : String(error)),
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetChanges = () => {
    setFullName(initialValues.fullName);
    setPhone(initialValues.phone);
    setJobTitle(initialValues.jobTitle);
    setTouched({});
  };

  const handleCopyEmail = async () => {
    if (!user.email) return;
    try {
      await navigator.clipboard.writeText(user.email);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      toast.error("Impossible de copier l'adresse e-mail");
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Les mots de passe ne correspondent pas.");
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { error } = await updatePassword(newPassword);
      if (error) throw error;
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Mot de passe mis à jour avec succès.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Erreur lors du changement de mot de passe.",
      );
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const roleLabel =
    role === "admin"
      ? "Administrateur (CA)"
      : role === "moderator"
        ? "Membre d'équipe LaboGraphie"
        : "Espace Client";

  return (
    <div className="space-y-6 max-w-5xl animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-primary">Mon Profil</h1>
          <p className="text-muted-foreground mt-1">
            Gérez votre identité, vos coordonnées et la sécurité de votre compte.
          </p>
        </div>

        {/* Complétude du profil auto-calculée */}
        <div className="bg-card border border-border rounded-2xl px-4 py-3 min-w-[240px]">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-muted-foreground flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              Profil complété
            </span>
            <span className="font-bold text-primary">{completion.pct}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                completion.pct === 100 ? "bg-emerald-500" : "bg-primary"
              }`}
              style={{ width: `${completion.pct}%` }}
            />
          </div>
          {completion.nextMissing ? (
            <p className="text-[11px] text-muted-foreground mt-1.5">
              À compléter : <span className="text-foreground font-medium">{completion.nextMissing}</span>
            </p>
          ) : (
            <p className="text-[11px] text-emerald-600 font-medium mt-1.5">
              Profil complet et synchronisé ✓
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3 items-start">
        {/* Colonne gauche : Carte identité + Rôle */}
        <div className="space-y-6 md:col-span-1">
          <Card className="bg-card border border-border">
            <CardContent className="pt-6">
              <div className="flex flex-col items-center text-center">
                <AvatarUpload
                  userId={user.id}
                  url={avatarUrl}
                  userName={userNameDisplay}
                  onUpload={handleAvatarUpload}
                />

                <h3 className="text-xl font-semibold mt-1">{userNameDisplay}</h3>
                {isTeamMember && jobTitle.trim() && (
                  <p className="text-xs font-medium text-primary/90 mt-0.5 flex items-center gap-1">
                    <Briefcase className="w-3 h-3" />
                    {jobTitle}
                  </p>
                )}

                <div className="flex items-center gap-1.5 mt-1 text-sm text-muted-foreground">
                  <span className="truncate max-w-[190px]">{user.email}</span>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    aria-label="Copier l'adresse e-mail"
                    className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {copiedEmail ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary">
                  <Shield className="h-3.5 w-3.5" />
                  <span className="text-xs font-semibold">{roleLabel}</span>
                </div>

                <div className="mt-5 pt-4 border-t border-border/60 w-full flex items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Membre depuis le {createdAt}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Affichage conditionnel : Accès équipe OU Raccourcis client */}
          {isTeamMember ? (
            <Card className="bg-card border border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-primary" />
                  Mes permissions actives
                </CardTitle>
                <CardDescription className="text-xs">
                  {isAdmin
                    ? "Accès complet Super Administrateur"
                    : `${activePermissions.length} module(s) activé(s) pour votre compte`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-1.5">
                  {activePermissions.slice(0, 10).map((perm) => (
                    <Badge key={perm.key} variant="secondary" className="text-[11px] font-normal">
                      {perm.label}
                    </Badge>
                  ))}
                  {activePermissions.length > 10 && (
                    <Badge variant="outline" className="text-[11px]">
                      +{activePermissions.length - 10} autres
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="bg-card border border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold">Mon espace client</CardTitle>
                <CardDescription className="text-xs">
                  Vos coordonnées pré-remplissent automatiquement vos demandes de devis et de contact.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                <Button variant="outline" size="sm" asChild className="justify-start">
                  <Link to="/dashboard/my-projects">Voir mes projets en cours</Link>
                </Button>
                <Button variant="outline" size="sm" asChild className="justify-start">
                  <Link to="/dashboard/my-quotes">Consulter mes devis</Link>
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Colonne droite : Informations personnelles + Sécurité */}
        <div className="space-y-6 md:col-span-2">
          <Card className="bg-card border border-border">
            <form onSubmit={handleSaveProfile} noValidate>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5 text-primary" />
                  Informations personnelles
                </CardTitle>
                <CardDescription>
                  Ces informations sont synchronisées sur l'ensemble du tableau de bord
                  {isTeamMember ? " (Kanban, Projets, Annuaire équipe)" : " et vos formulaires de contact"}.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="fullName">Nom complet *</Label>
                  <div className="relative">
                    <Input
                      id="fullName"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      onBlur={() => setTouched((prev) => ({ ...prev, fullName: true }))}
                      placeholder="Votre nom complet"
                      aria-invalid={Boolean(fieldErrors.fullName)}
                      className={`pr-9 ${
                        fieldErrors.fullName ? "border-destructive focus-visible:ring-destructive" : ""
                      }`}
                    />
                    {fullName.trim().length >= 2 && !fieldErrors.fullName && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 absolute right-3 top-1/2 -translate-y-1/2" />
                    )}
                  </div>
                  {fieldErrors.fullName && (
                    <p className="text-destructive text-xs flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="phone">Numéro de téléphone</Label>
                  <div className="relative">
                    <Input
                      id="phone"
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      onBlur={() => setTouched((prev) => ({ ...prev, phone: true }))}
                      placeholder="+237 6XX XX XX XX"
                      aria-invalid={Boolean(fieldErrors.phone)}
                      className={`pr-9 ${
                        fieldErrors.phone ? "border-destructive focus-visible:ring-destructive" : ""
                      }`}
                    />
                    {phone.replace(/[^\d+]/g, "").length >= 7 && !fieldErrors.phone && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 absolute right-3 top-1/2 -translate-y-1/2" />
                    )}
                  </div>
                  {fieldErrors.phone && (
                    <p className="text-destructive text-xs flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>

                {/* Champ conditionnel : intitulé de poste pour les membres de l'équipe */}
                {isTeamMember && (
                  <div className="grid gap-1.5">
                    <Label htmlFor="jobTitle">Poste / Spécialité au sein de LaboGraphie</Label>
                    <Input
                      id="jobTitle"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="Ex. Développeuse Full-Stack, CTO, Chef de projet..."
                    />
                  </div>
                )}

                <div className="grid gap-1.5">
                  <Label htmlFor="emailReadonly" className="text-muted-foreground">
                    Adresse e-mail (identifiant de connexion)
                  </Label>
                  <Input id="emailReadonly" value={user.email || ""} disabled className="bg-muted" />
                </div>
              </CardContent>

              <CardFooter className="flex items-center justify-between border-t pt-5 gap-3 flex-wrap">
                <span className="text-xs text-muted-foreground">
                  {isDirty ? "Modifications non enregistrées" : "Toutes vos informations sont à jour"}
                </span>
                <div className="flex items-center gap-2">
                  {isDirty && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={handleResetChanges}
                      className="gap-1.5"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Annuler
                    </Button>
                  )}
                  <Button
                    type="submit"
                    disabled={isSaving || profileLoading || !isDirty || hasProfileErrors}
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Sauvegarde...
                      </>
                    ) : (
                      <>
                        <Save className="mr-2 h-4 w-4" />
                        Enregistrer
                      </>
                    )}
                  </Button>
                </div>
              </CardFooter>
            </form>
          </Card>

          {/* Carte Sécurité : Changement de mot de passe intégré */}
          <Card className="bg-card border border-border">
            <form onSubmit={handleChangePassword} noValidate>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <KeyRound className="h-5 w-5 text-primary" />
                  Sécurité & Mot de passe
                </CardTitle>
                <CardDescription>
                  Modifiez votre mot de passe directement sans vous déconnecter.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="newPassword">Nouveau mot de passe</Label>
                  <div className="relative">
                    <Input
                      id="newPassword"
                      type={showNewPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Au moins 6 caractères"
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={showNewPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {newPassword.length > 0 && (
                    <div className="mt-1 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-muted-foreground">Robustesse</span>
                        <span className="font-semibold">{passwordStrength.label}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${passwordStrength.barClass}`}
                          style={{ width: `${passwordStrength.pct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Affichage conditionnel : confirmation dès saisie */}
                {newPassword.length >= 4 && (
                  <div className="grid gap-1.5 animate-in fade-in-0 slide-in-from-top-1 duration-200">
                    <Label htmlFor="confirmNewPassword">Confirmer le nouveau mot de passe</Label>
                    <div className="relative">
                      <Input
                        id="confirmNewPassword"
                        type={showNewPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Retapez le nouveau mot de passe"
                        aria-invalid={Boolean(confirmPassword && confirmPassword !== newPassword)}
                        className={`pr-9 ${
                          confirmPassword && confirmPassword !== newPassword
                            ? "border-destructive focus-visible:ring-destructive"
                            : ""
                        }`}
                      />
                      {confirmPassword && confirmPassword === newPassword && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 absolute right-3 top-1/2 -translate-y-1/2" />
                      )}
                    </div>
                    {confirmPassword && confirmPassword !== newPassword && (
                      <p className="text-destructive text-xs flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        Les mots de passe ne correspondent pas.
                      </p>
                    )}
                  </div>
                )}
              </CardContent>

              <CardFooter className="flex justify-end border-t pt-5">
                <Button
                  type="submit"
                  variant="outline"
                  disabled={
                    isUpdatingPassword ||
                    newPassword.length < 6 ||
                    newPassword !== confirmPassword
                  }
                >
                  {isUpdatingPassword ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Mise à jour...
                    </>
                  ) : (
                    "Mettre à jour le mot de passe"
                  )}
                </Button>
              </CardFooter>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
