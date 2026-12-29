import { AuthFormCornerFolk, AuthOuterMemphisFolk } from "@/components/auth/AuthMemphisFolkDecor";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/useAuth";
import { useLocalizedNavigate } from "@/hooks/useLocalizedNavigate";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";

const COUNTRY_CODES = [
  { code: "+237", country: "Cameroun (CM)" },
  { code: "+33", country: "France (FR)" },
  { code: "+225", country: "Côte d'Ivoire (CI)" },
  { code: "+221", country: "Sénégal (SN)" },
  { code: "+241", country: "Gabon (GA)" },
  { code: "+242", country: "Congo (CG)" },
  { code: "+243", country: "RDC (CD)" },
  { code: "+1", country: "USA/Canada" },
];

const EMAIL_DOMAINS = ["gmail.com", "yahoo.fr", "outlook.com", "icloud.com", "labographie.com"];

const Auth = () => {
  const { t } = useTranslation();
  const emailSchema = useMemo(() => z.string().email(t("auth.emailInvalid")), [t]);
  const passwordSchema = useMemo(() => z.string().min(6, t("auth.passwordTooShort")), [t]);
  const phoneSchema = useMemo(
    () => z.string().min(6, t("auth.phoneInvalid")).max(15, t("auth.phoneTooLong")),
    [t],
  );

  const [view, setView] = useState<"login" | "signup" | "forgot_password">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [countryCode, setCountryCode] = useState("+237");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<{
    fullName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
    phone?: string;
  }>({});

  const { user, loading, signIn, signUp, resetPassword } = useAuth();
  const navigate = useLocalizedNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from;

  useEffect(() => {
    if (user && !loading && !isSubmitting) {
      navigate(fromPath || "/dashboard", { replace: true });
    }
  }, [user, loading, navigate, isSubmitting, fromPath]);

  // Suggestions d'auto-complétion de domaine email
  const emailSuggestions = useMemo(() => {
    const trimmed = email.trim();
    if (!trimmed || trimmed.includes(" ")) return [];
    const atIndex = trimmed.indexOf("@");
    if (atIndex === -1) {
      if (trimmed.length < 2) return [];
      return EMAIL_DOMAINS.slice(0, 3).map((d) => `${trimmed}@${d}`);
    }
    const local = trimmed.slice(0, atIndex);
    const domainPart = trimmed.slice(atIndex + 1).toLowerCase();
    if (!local) return [];
    return EMAIL_DOMAINS
      .filter((d) => d.startsWith(domainPart) && d !== domainPart)
      .slice(0, 4)
      .map((d) => `${local}@${d}`);
  }, [email]);

  // Force du mot de passe auto-calculée (mode inscription)
  const passwordStrength = useMemo(() => {
    const checks = {
      length: password.length >= 6,
      strongLength: password.length >= 8,
      hasNumber: /\d/.test(password),
      hasUpper: /[A-Z]/.test(password),
      hasSpecial: /[^A-Za-z0-9]/.test(password),
    };
    const score =
      (checks.length ? 1 : 0) +
      (checks.strongLength ? 1 : 0) +
      (checks.hasNumber ? 1 : 0) +
      (checks.hasUpper ? 1 : 0) +
      (checks.hasSpecial ? 1 : 0);

    if (!password) return { score: 0, pct: 0, label: "", barClass: "bg-muted", checks };
    if (score <= 2) return { score, pct: 33, label: "Faible", barClass: "bg-red-500", checks };
    if (score <= 3) return { score, pct: 66, label: "Moyen", barClass: "bg-amber-500", checks };
    return { score, pct: 100, label: "Fort", barClass: "bg-emerald-500", checks };
  }, [password]);

  // Numéro international auto-calculé
  const formattedPhonePreview = useMemo(() => {
    const digits = phone.replace(/[^\d]/g, "");
    if (!digits) return "";
    const grouped = digits.replace(/(\d{3})(?=\d)/g, "$1 ").trim();
    return `${countryCode} ${grouped}`;
  }, [countryCode, phone]);

  const validateSingleField = (field: string, val: string) => {
    if (field === "fullName" && view === "signup") {
      return val.trim().length > 0 && val.trim().length < 2
        ? "Veuillez saisir au moins 2 caractères"
        : undefined;
    }
    if (field === "email") {
      if (!val.trim()) return t("auth.emailInvalid");
      const res = emailSchema.safeParse(val.trim());
      return res.success ? undefined : res.error.errors[0].message;
    }
    if (field === "password" && view !== "forgot_password") {
      const res = passwordSchema.safeParse(val);
      return res.success ? undefined : res.error.errors[0].message;
    }
    if (field === "confirmPassword" && view === "signup") {
      if (!val) return "Veuillez confirmer votre mot de passe";
      return val !== password ? "Les mots de passe ne correspondent pas" : undefined;
    }
    if (field === "phone" && view === "signup") {
      const cleaned = val.replace(/\s+/g, "");
      const res = phoneSchema.safeParse(cleaned);
      return res.success ? undefined : res.error.errors[0].message;
    }
    return undefined;
  };

  const handleFieldChange = (field: string, value: string, setter: (v: string) => void) => {
    setter(value);
    if (touched[field]) {
      setErrors((prev) => ({ ...prev, [field]: validateSingleField(field, value) }));
    }
    // Re-valider confirmPassword si password change
    if (field === "password" && touched.confirmPassword && view === "signup") {
      setErrors((prev) => ({
        ...prev,
        confirmPassword:
          confirmPassword && confirmPassword !== value
            ? "Les mots de passe ne correspondent pas"
            : undefined,
      }));
    }
  };

  const handleFieldBlur = (field: string, value: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({ ...prev, [field]: validateSingleField(field, value) }));
  };

  const validateForm = () => {
    const newErrors: typeof errors = {};
    const nextTouched: Record<string, boolean> = { email: true };

    const emailErr = validateSingleField("email", email);
    if (emailErr) newErrors.email = emailErr;

    if (view !== "forgot_password") {
      nextTouched.password = true;
      const passErr = validateSingleField("password", password);
      if (passErr) newErrors.password = passErr;
    }

    if (view === "signup") {
      nextTouched.phone = true;
      nextTouched.fullName = true;
      const phoneErr = validateSingleField("phone", phone);
      if (phoneErr) newErrors.phone = phoneErr;
      const nameErr = validateSingleField("fullName", fullName);
      if (nameErr) newErrors.fullName = nameErr;

      if (password.length >= 4) {
        nextTouched.confirmPassword = true;
        const confirmErr = validateSingleField("confirmPassword", confirmPassword);
        if (confirmErr) newErrors.confirmPassword = confirmErr;
      }
    }

    setTouched((prev) => ({ ...prev, ...nextTouched }));
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const switchView = (nextView: "login" | "signup" | "forgot_password") => {
    setView(nextView);
    setErrors({});
    setTouched({});
    setConfirmPassword("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    setIsSubmitting(true);

    try {
      if (view === "login") {
        const { error } = await signIn(email.trim(), password);
        if (error) {
          if (error.message.includes("Invalid login credentials")) {
            toast.error(t("auth.invalidCredentials"));
          } else if (error.message.includes("Email not confirmed")) {
            toast.error(t("auth.emailNotConfirmed"));
          } else {
            toast.error(error.message);
          }
        } else {
          toast.success(t("auth.loginSuccess"));
          navigate(fromPath || "/dashboard", { replace: true });
        }
      } else if (view === "signup") {
        const fullPhone = formattedPhonePreview || `${countryCode} ${phone}`;
        const { error } = await signUp(email.trim(), password, fullName.trim(), fullPhone);
        if (error) {
          if (error.message.includes("already registered")) {
            toast.error(t("auth.emailAlreadyRegistered"));
          } else {
            toast.error(error.message);
          }
        } else {
          toast.success(t("auth.signupSuccess"));
          switchView("login");
        }
      } else if (view === "forgot_password") {
        const { error } = await resetPassword(email.trim());
        if (error) {
          toast.error(error.message);
        } else {
          toast.success(t("auth.resetSuccess"));
          switchView("login");
        }
      }
    } catch {
      toast.error(t("auth.unexpectedError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const isEmailValid = Boolean(email.trim()) && emailSchema.safeParse(email.trim()).success;
  const isPhoneValid =
    Boolean(phone.trim()) && phoneSchema.safeParse(phone.replace(/\s+/g, "")).success;

  return (
    <div className="min-h-screen bg-muted/50 flex flex-col relative overflow-x-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/5 via-transparent to-transparent -z-10" />
      <AuthOuterMemphisFolk />
      <Header />

      <section className="flex-1 flex items-center justify-center py-12 md:py-24 px-4 sm:px-6 md:px-8 mt-20 md:mt-0 relative z-10">
        <div className="w-full max-w-5xl bg-background md:bg-muted rounded-[2rem] md:rounded-[2.5rem] p-3 md:p-2 shadow-2xl md:shadow-xl border border-border flex flex-col md:flex-row overflow-hidden min-h-0 md:min-h-[700px]">
          {/* Mobile Banner (Hidden on Desktop) */}
          <div className="md:hidden relative h-40 sm:h-48 rounded-3xl overflow-hidden mb-2 shadow-sm shrink-0">
            <div className="absolute inset-0 bg-gradient-to-t from-primary/90 to-primary/40 z-10" />
            <img
              src="/auth-bg.png"
              alt="LaboGraphie"
              className="absolute inset-0 w-full h-full object-cover mix-blend-luminosity opacity-80"
            />
            <div className="relative z-20 flex flex-col items-center justify-center h-full text-white p-6 text-center">
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight">{t("auth.bannerTitle")}</h3>
              <p className="text-white/80 text-xs sm:text-sm mt-1">{t("auth.bannerSubtitle")}</p>
            </div>
          </div>

          {/* Left Column - Form (with subtle Memphis & Elementary Folk corner flourishes) */}
          <div className="w-full md:w-1/2 p-5 sm:p-8 lg:p-14 flex flex-col justify-center bg-background md:bg-transparent rounded-3xl relative">
            <AuthFormCornerFolk />

            <div className="max-w-md w-full mx-auto relative z-10">
              <h2 className="text-primary text-center md:text-left mb-2 font-bold text-2xl sm:text-3xl">
                {view === "login" && t("auth.welcomeBack")}
                {view === "signup" && t("auth.createAccount")}
                {view === "forgot_password" && t("auth.forgotPassword")}
              </h2>
              <p className="text-muted-foreground text-center md:text-left mb-8 text-sm">
                {view === "login" && t("auth.loginSubtitle")}
                {view === "signup" && t("auth.signupSubtitle")}
                {view === "forgot_password" && t("auth.forgotSubtitle")}
              </p>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {view === "signup" && (
                  <>
                    <div>
                      <Label htmlFor="fullName">{t("auth.fullName")}</Label>
                      <div className="relative mt-1.5">
                        <Input
                          id="fullName"
                          type="text"
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => handleFieldChange("fullName", e.target.value, setFullName)}
                          onBlur={(e) => handleFieldBlur("fullName", e.target.value)}
                          placeholder={t("auth.fullNamePlaceholder")}
                          aria-invalid={Boolean(errors.fullName)}
                          className={`bg-background pr-9 ${
                            errors.fullName ? "border-destructive focus-visible:ring-destructive" : ""
                          }`}
                        />
                        {fullName.trim().length >= 2 && !errors.fullName && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 absolute right-3 top-1/2 -translate-y-1/2" />
                        )}
                      </div>
                      {errors.fullName && (
                        <p className="text-destructive text-xs mt-1 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          {errors.fullName}
                        </p>
                      )}
                    </div>

                    <div>
                      <Label htmlFor="phone">{t("auth.phone")}</Label>
                      <div className="flex gap-2 mt-1.5">
                        <Select value={countryCode} onValueChange={setCountryCode}>
                          <SelectTrigger className="w-[96px] shrink-0 bg-background" aria-label={t("auth.phoneCode")}>
                            <span className="font-medium text-sm">{countryCode}</span>
                          </SelectTrigger>
                          <SelectContent>
                            {COUNTRY_CODES.map((country) => (
                              <SelectItem key={country.code} value={country.code}>
                                <span className="font-medium">{country.code}</span>{" "}
                                <span className="text-muted-foreground text-xs">{country.country}</span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <div className="relative flex-1">
                          <Input
                            id="phone"
                            type="tel"
                            autoComplete="tel-national"
                            value={phone}
                            onChange={(e) => handleFieldChange("phone", e.target.value, setPhone)}
                            onBlur={(e) => handleFieldBlur("phone", e.target.value)}
                            placeholder="6XX XX XX XX"
                            aria-invalid={Boolean(errors.phone)}
                            className={`bg-background pr-9 ${
                              errors.phone ? "border-destructive focus-visible:ring-destructive" : ""
                            }`}
                          />
                          {isPhoneValid && !errors.phone && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 absolute right-3 top-1/2 -translate-y-1/2" />
                          )}
                        </div>
                      </div>
                      {formattedPhonePreview && !errors.phone && (
                        <p className="text-[11px] text-muted-foreground mt-1">
                          Format enregistré : <span className="font-medium text-foreground">{formattedPhonePreview}</span>
                        </p>
                      )}
                      {errors.phone && (
                        <p className="text-destructive text-xs mt-1 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          {errors.phone}
                        </p>
                      )}
                    </div>
                  </>
                )}

                <div>
                  <Label htmlFor="email">{t("auth.email")}</Label>
                  <div className="relative mt-1.5">
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => handleFieldChange("email", e.target.value, setEmail)}
                      onBlur={(e) => handleFieldBlur("email", e.target.value)}
                      placeholder="vous@exemple.com"
                      aria-invalid={Boolean(errors.email)}
                      className={`bg-background pr-9 ${
                        errors.email ? "border-destructive focus-visible:ring-destructive" : ""
                      }`}
                    />
                    {isEmailValid && !errors.email && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 absolute right-3 top-1/2 -translate-y-1/2" />
                    )}
                  </div>

                  {/* Auto-complétion domaine email en 1 clic */}
                  {emailSuggestions.length > 0 && !isEmailValid && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {emailSuggestions.map((suggestion) => (
                        <button
                          key={suggestion}
                          type="button"
                          onClick={() => {
                            setEmail(suggestion);
                            setTouched((prev) => ({ ...prev, email: true }));
                            setErrors((prev) => ({ ...prev, email: undefined }));
                          }}
                          className="text-[11px] px-2.5 py-1 rounded-full bg-primary/8 hover:bg-primary/15 text-primary border border-primary/20 transition-colors inline-flex items-center gap-1"
                        >
                          <Sparkles className="w-2.5 h-2.5" />
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  )}

                  {errors.email && (
                    <p className="text-destructive text-xs mt-1 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      {errors.email}
                    </p>
                  )}
                </div>

                {view !== "forgot_password" && (
                  <div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor="password">{t("auth.password")}</Label>
                      {view === "login" && (
                        <button
                          type="button"
                          onClick={() => switchView("forgot_password")}
                          className="text-xs text-primary font-medium hover:underline"
                        >
                          {t("auth.forgotLink")}
                        </button>
                      )}
                    </div>
                    <div className="relative mt-1.5">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete={view === "login" ? "current-password" : "new-password"}
                        value={password}
                        onChange={(e) => handleFieldChange("password", e.target.value, setPassword)}
                        onBlur={(e) => handleFieldBlur("password", e.target.value)}
                        placeholder="••••••••"
                        aria-invalid={Boolean(errors.password)}
                        className={`bg-background pr-10 ${
                          errors.password ? "border-destructive focus-visible:ring-destructive" : ""
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* Indicateur de force auto-calculé en mode inscription */}
                    {view === "signup" && password.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-muted-foreground">Sécurité du mot de passe</span>
                          <span className="font-semibold text-foreground">{passwordStrength.label}</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${passwordStrength.barClass}`}
                            style={{ width: `${passwordStrength.pct}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                          <span className={passwordStrength.checks.length ? "text-emerald-600 font-medium" : ""}>
                            ✓ 6+ caractères
                          </span>
                          <span className={passwordStrength.checks.hasUpper ? "text-emerald-600 font-medium" : ""}>
                            ✓ 1 majuscule
                          </span>
                          <span className={passwordStrength.checks.hasNumber ? "text-emerald-600 font-medium" : ""}>
                            ✓ 1 chiffre
                          </span>
                        </div>
                      </div>
                    )}

                    {errors.password && (
                      <p className="text-destructive text-xs mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {errors.password}
                      </p>
                    )}
                  </div>
                )}

                {/* Affichage conditionnel : confirmation mot de passe en inscription */}
                {view === "signup" && password.length >= 4 && (
                  <div className="animate-in fade-in-0 slide-in-from-top-1 duration-200">
                    <Label htmlFor="confirmPassword">Confirmer le mot de passe</Label>
                    <div className="relative mt-1.5">
                      <Input
                        id="confirmPassword"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) =>
                          handleFieldChange("confirmPassword", e.target.value, setConfirmPassword)
                        }
                        onBlur={(e) => handleFieldBlur("confirmPassword", e.target.value)}
                        placeholder="Retapez votre mot de passe"
                        aria-invalid={Boolean(errors.confirmPassword)}
                        className={`bg-background pr-9 ${
                          errors.confirmPassword
                            ? "border-destructive focus-visible:ring-destructive"
                            : ""
                        }`}
                      />
                      {confirmPassword && confirmPassword === password && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 absolute right-3 top-1/2 -translate-y-1/2" />
                      )}
                    </div>
                    {errors.confirmPassword && (
                      <p className="text-destructive text-xs mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {errors.confirmPassword}
                      </p>
                    )}
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full rounded-full h-11 mt-2"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? t("auth.pleaseWait")
                    : view === "login"
                      ? t("auth.logIn")
                      : view === "signup"
                        ? t("auth.createAccount")
                        : t("auth.sendLink")}
                </Button>
              </form>

              <div className="mt-6 text-center space-y-2 flex flex-col">
                {view === "forgot_password" && (
                  <button
                    type="button"
                    onClick={() => switchView("login")}
                    className="text-muted-foreground font-medium hover:text-primary transition-colors text-sm"
                  >
                    {t("auth.backToLogin")}
                  </button>
                )}

                {view !== "forgot_password" && (
                  <button
                    type="button"
                    onClick={() => switchView(view === "login" ? "signup" : "login")}
                    className="text-muted-foreground font-medium hover:text-primary transition-colors text-sm"
                  >
                    {view === "login" ? t("auth.noAccount") : t("auth.hasAccount")}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right Column - Image */}
          <div className="hidden md:flex md:w-1/2 relative bg-primary rounded-[2rem] overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-t from-primary/90 via-primary/40 to-transparent z-10" />
            <div className="absolute inset-0 bg-black/20 z-10" />
            <img
              src="/auth-bg.png"
              alt="LaboGraphie Universe"
              className="absolute inset-0 w-full h-full object-cover mix-blend-luminosity opacity-80 group-hover:scale-105 transition-transform duration-700"
            />

            <div className="relative z-20 flex flex-col justify-end p-12 lg:p-16 h-full text-white">
              <div className="w-16 h-1 bg-white/30 rounded-full mb-6" />
              <h3 className="text-3xl lg:text-4xl font-bold mb-4 leading-tight">{t("auth.sideTitle")}</h3>
              <p className="text-white/80 leading-relaxed text-sm lg:text-base">
                {t("auth.sideDescription")}
              </p>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Auth;
