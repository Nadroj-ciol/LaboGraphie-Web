import contact from "@/assets/contact-studio-consultation.webp";
import FadeIn from "@/components/FadeIn";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { services } from "@/data/services";
import { useAuth } from "@/hooks/useAuth";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useExchangeRates, DEFAULT_EXCHANGE_RATES } from "@/hooks/usePricing";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { formatCurrency, toCurrency } from "@/lib/currency";
import { AlertCircle, CheckCircle2, Clock, DollarSign, Mail, MapPin, Phone, Sparkles, Wrench } from "lucide-react";
import { site } from "@/data/site";
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { useLocalizedNavigate } from "@/hooks/useLocalizedNavigate";
import { LocalizedLink as Link } from "@/components/LocalizedLink";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import type { QuoteData } from "./QuoteCalculator";

const Contact = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useLocalizedNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data: profile } = useUserProfile(user?.id);

  const quoteData = location.state?.quoteData as QuoteData | undefined;
  const planData = location.state?.planData as { planName: string; planType: string; price: number; currency?: string } | undefined;
  const { data: exchangeRates = DEFAULT_EXCHANGE_RATES } = useExchangeRates();

  const contactInfo = [
    {
      icon: Mail,
      title: t("contact.writeUsTitle"),
      description: t("contact.writeUsDescription"),
      value: site.email,
      href: `mailto:${site.email}`,
    },
    {
      icon: MapPin,
      title: t("contact.visitUsTitle"),
      description: t("contact.visitUsDescription"),
      value: site.address,
      href: "https://www.google.com/maps/search/?api=1&query=Bastos,+Yaound%C3%A9,+Cameroun",
    },
    {
      icon: Phone,
      title: t("contact.callUsTitle"),
      description: t("contact.callUsDescription"),
      value: site.phone,
      href: site.phoneHref,
    },
  ];

  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    email: "",
    service: quoteData?.serviceSlug || "",
    budgetRange: "",
    timeline: "normal",
    notes: "",
  });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const EMAIL_DOMAINS = ["gmail.com", "yahoo.fr", "outlook.com", "icloud.com", "labographie.com"];

  const fieldErrors = useMemo(() => {
    const errs: { fullName?: string; phone?: string; email?: string } = {};
    if (touched.fullName && formData.fullName.trim().length < 2) {
      errs.fullName = "Veuillez saisir votre nom complet (2 caractères min.)";
    }
    const cleanPhone = formData.phone.replace(/[^\d+]/g, "");
    if (touched.phone && cleanPhone.length < 7) {
      errs.phone = "Veuillez saisir un numéro de téléphone valide";
    }
    if (touched.email && formData.email.trim()) {
      const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim());
      if (!ok) errs.email = "Format d'adresse e-mail invalide";
    }
    return errs;
  }, [formData.fullName, formData.phone, formData.email, touched]);

  const emailSuggestions = useMemo(() => {
    const trimmed = formData.email.trim();
    if (!trimmed || trimmed.includes(" ")) return [];
    const atIndex = trimmed.indexOf("@");
    if (atIndex === -1) {
      if (trimmed.length < 2) return [];
      return EMAIL_DOMAINS.slice(0, 3).map((d) => `${trimmed}@${d}`);
    }
    const local = trimmed.slice(0, atIndex);
    const domain = trimmed.slice(atIndex + 1).toLowerCase();
    if (!local) return [];
    return EMAIL_DOMAINS
      .filter((d) => d.startsWith(domain) && d !== domain)
      .slice(0, 3)
      .map((d) => `${local}@${d}`);
  }, [formData.email]);

  // Champ auto-calculé : délai de réponse estimé & priorité selon le contexte
  const autoResponseMeta = useMemo(() => {
    if (formData.timeline === "urgent" || quoteData?.urgency === "urgent") {
      return { label: "Priorité haute · Réponse estimée sous 2h ouvrées", tone: "text-amber-700 bg-amber-500/10 border-amber-500/25" };
    }
    if (formData.budgetRange === "> 3M FCFA" || formData.budgetRange === "1M – 3M FCFA") {
      return { label: "Accompagnement dédié · Réponse sous 4h ouvrées", tone: "text-primary bg-primary/10 border-primary/20" };
    }
    return { label: "Réponse garantie sous 24h ouvrées", tone: "text-emerald-700 bg-emerald-500/10 border-emerald-500/25" };
  }, [formData.timeline, formData.budgetRange, quoteData?.urgency]);

  const quickNoteSuggestions = useMemo(() => {
    if (quoteData || planData) {
      return [
        "Je souhaite planifier un appel de cadrage cette semaine.",
        "Pouvez-vous m'envoyer une proposition détaillée avec calendrier ?",
      ];
    }
    return [
      "Je souhaite un devis détaillé pour ce service.",
      "Pouvons-nous organiser un appel découverte de 15 min ?",
      "J'ai déjà un cahier des charges à vous partager.",
    ];
  }, [quoteData, planData]);

  // Pre-fill form with user data when logged in
  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        fullName: profile?.full_name || prev.fullName,
        email: user.email || prev.email,
        phone: profile?.phone || prev.phone,
      }));
    }
  }, [user, profile]);

  useEffect(() => {
    if (quoteData) {
      setFormData(prev => ({
        ...prev,
        service: quoteData.serviceSlug,
      }));
    }
  }, [quoteData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setTouched({ fullName: true, phone: true, email: true });

    const cleanPhone = formData.phone.replace(/[^\d+]/g, "");
    const emailInvalid =
      Boolean(formData.email.trim()) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim());

    if (formData.fullName.trim().length < 2 || cleanPhone.length < 7 || emailInvalid) {
      toast.error(t("contact.requiredFieldsError"));
      return;
    }

    const enrichedNotes = [
      formData.notes.trim(),
      !quoteData && !planData && formData.service && formData.budgetRange
        ? `[Budget envisagé : ${formData.budgetRange}]`
        : "",
      !quoteData && !planData && formData.service && formData.timeline
        ? `[Délai souhaité : ${formData.timeline === "urgent" ? "Urgent (< 2 sem.)" : formData.timeline === "flexible" ? "Flexible" : "Normal (1–2 mois)"}]`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    setIsSubmitting(true);

    try {
      if (quoteData) {
        // Submit quote request to database
        const { error } = await supabase.from("quote_requests").insert({
          user_id: user?.id ?? null,
          full_name: formData.fullName,
          phone: formData.phone,
          email: formData.email || null,
          service_slug: quoteData.serviceSlug,
          service_title: quoteData.serviceTitle,
          complexity_label: quoteData.complexityLabel,
          complexity_multiplier: quoteData.complexityMultiplier,
          estimated_hours: quoteData.estimatedHours,
          urgency: quoteData.urgency,
          base_price: quoteData.basePrice,
          estimated_min: quoteData.estimatedMin,
          estimated_max: quoteData.estimatedMax,
          currency: quoteData.currency,
          notes: formData.notes || null,
        });

        if (error) throw error;

        queryClient.invalidateQueries({ queryKey: ["user_quotes"] });
        queryClient.invalidateQueries({ queryKey: ["quote_requests"] });
        toast.success(t("contact.quoteSuccess"));
        navigate("/contact", { replace: true, state: null });
      } else if (planData) {
        // Submit plan inquiry to database
        const { error } = await supabase.from("quote_requests").insert({
          user_id: user?.id ?? null,
          full_name: formData.fullName,
          phone: formData.phone,
          email: formData.email || null,
          service_slug: `${planData.planType}-plan`,
          service_title: `${planData.planName} (${planData.planType})`,
          complexity_label: "Plan Inquiry",
          complexity_multiplier: 1,
          estimated_hours: 1,
          urgency: "standard",
          base_price: planData.price,
          estimated_min: planData.price,
          estimated_max: planData.price,
          currency: planData.currency || "FCFA",
          notes: formData.notes || null,
        });

        if (error) throw error;

        queryClient.invalidateQueries({ queryKey: ["user_quotes"] });
        queryClient.invalidateQueries({ queryKey: ["quote_requests"] });
        toast.success(t("contact.genericSuccess"));
        navigate("/contact", { replace: true, state: null });
      } else {
        // Regular contact form - save to contacts table
        const { error } = await supabase.from("contacts").insert({
          full_name: formData.fullName.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim() || null,
          service: formData.service || null,
          notes: enrichedNotes || null,
        });

        if (error) throw error;

        queryClient.invalidateQueries({ queryKey: ["contacts"] });
        toast.success(t("contact.messageSuccess"));
      }

      // Reset form
      setFormData({
        fullName: "",
        phone: "",
        email: "",
        service: "",
        budgetRange: "",
        timeline: "normal",
        notes: "",
      });
      setTouched({});
    } catch (error) {
      console.error("Error submitting form:", error);
      toast.error(t("contact.submitError"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Hero Section */}
      <section className="pt-32 pb-16 px-4">
        <div className="container-custom mx-auto text-center">
          <FadeIn>
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground mb-4">
              <Link to="/" className="hover:text-primary transition-colors">{t("common.nav.home")}</Link>
              <span>/</span>
              <span className="text-primary">{t("contact.breadcrumbLabel")}</span>
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground mb-6">
              {quoteData ? t("contact.titleQuote") : planData ? t("contact.titlePlan") : t("contact.titleDefault")}
            </h1>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              {quoteData
                ? t("contact.descriptionQuote")
                : planData
                  ? t("contact.descriptionPlan")
                  : t("contact.descriptionDefault")}
            </p>
          </FadeIn>
        </div>
      </section>

      {/* Quote Summary (if coming from calculator or pricing) */}
      {(quoteData || planData) && (
        <section className="pb-8 px-4">
          <div className="container mx-auto section-padding">
            <FadeIn>
              <div className="max-w-4xl mx-auto bg-primary rounded-2xl p-6 text-primary-foreground">
                <h3 className="text-xl font-bold mb-4">
                  {quoteData ? t("contact.quoteSummaryTitle") : t("contact.planSummaryTitle")}
                </h3>
                {quoteData ? (
                  <div className="grid md:grid-cols-4 gap-4">
                    <div className="flex items-center gap-3">
                      <Wrench className="w-5 h-5 text-accent" />
                      <div>
                        <p className="text-sm text-primary-foreground/70">{t("contact.service")}</p>
                        <p className="font-medium">{quoteData.serviceTitle}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Clock className="w-5 h-5 text-accent" />
                      <div>
                        <p className="text-sm text-primary-foreground/70">{t("contact.estimatedDelay")}</p>
                        <p className="font-medium">{quoteData.estimatedHours} {t("contact.days", { s: quoteData.estimatedHours > 1 ? "s" : "" })}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Clock className="w-5 h-5 text-accent" />
                      <div>
                        <p className="text-sm text-primary-foreground/70">{t("contact.urgency")}</p>
                        <p className="font-medium capitalize">{quoteData.urgency}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <DollarSign className="w-5 h-5 text-accent" />
                      <div>
                        <p className="text-sm text-primary-foreground/70">{t("contact.estimation")}</p>
                        <p className="font-bold text-lg">
                          {formatCurrency(quoteData.estimatedMin, toCurrency(quoteData.currency), exchangeRates)} - {formatCurrency(quoteData.estimatedMax, toCurrency(quoteData.currency), exchangeRates)}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : planData ? (
                  <div className="grid md:grid-cols-3 gap-4">
                    <div>
                      <p className="text-sm text-primary-foreground/70">{t("contact.planName")}</p>
                      <p className="font-medium">{planData.planName}</p>
                    </div>
                    <div>
                      <p className="text-sm text-primary-foreground/70">{t("contact.planType")}</p>
                      <p className="font-medium capitalize">{planData.planType}</p>
                    </div>
                    <div>
                      <p className="text-sm text-primary-foreground/70">{t("contact.rate")}</p>
                      <p className="font-bold text-lg">{planData.price.toLocaleString("fr-FR")} FCFA/h</p>
                    </div>
                  </div>
                ) : null}
              </div>
            </FadeIn>
          </div>
        </section>
      )}

      {/* Contact Form Section */}
      <section className="pb-20 px-4">
        <div className="container mx-auto section-padding">
          <FadeIn>
            <div className="grid lg:grid-cols-2 gap-12 mx-auto">
              {/* Image */}
              <div className="rounded-2xl overflow-hidden">
                <img
                  src={contact}
                  alt="Équipe LaboGraphie au travail"
                  className="w-full h-full object-cover min-h-[400px]"
                />
              </div>

              {/* Form */}
              <div className="bg-muted rounded-2xl p-8">
                <h2 className="text-3xl font-bold text-foreground mb-6">
                  {quoteData || planData ? t("contact.yourInfo") : t("contact.titleDefault")}
                </h2>

                <form className="space-y-5" onSubmit={handleSubmit} noValidate>
                  <div>
                    <label className="block font-medium text-foreground mb-2">
                      {t("contact.fullName")} <span className="text-destructive">*</span>
                    </label>
                    <div className="relative">
                      <Input
                        autoComplete="name"
                        className={`bg-transparent h-12 pr-9 ${
                          fieldErrors.fullName ? "border-destructive focus-visible:ring-destructive" : ""
                        }`}
                        value={formData.fullName}
                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                        onBlur={() => setTouched((prev) => ({ ...prev, fullName: true }))}
                        aria-invalid={Boolean(fieldErrors.fullName)}
                        required
                      />
                      {formData.fullName.trim().length >= 2 && !fieldErrors.fullName && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 absolute right-3 top-1/2 -translate-y-1/2" />
                      )}
                    </div>
                    {fieldErrors.fullName && (
                      <p className="text-destructive text-xs mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {fieldErrors.fullName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block font-medium text-foreground mb-2">
                      {t("contact.phone")} <span className="text-destructive">*</span>
                    </label>
                    <div className="relative">
                      <Input
                        type="tel"
                        autoComplete="tel"
                        placeholder={t("contact.phonePlaceholder")}
                        className={`bg-transparent border-border pr-9 ${
                          fieldErrors.phone ? "border-destructive focus-visible:ring-destructive" : ""
                        }`}
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        onBlur={() => setTouched((prev) => ({ ...prev, phone: true }))}
                        aria-invalid={Boolean(fieldErrors.phone)}
                        required
                      />
                      {formData.phone.replace(/[^\d+]/g, "").length >= 7 && !fieldErrors.phone && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 absolute right-3 top-1/2 -translate-y-1/2" />
                      )}
                    </div>
                    {fieldErrors.phone && (
                      <p className="text-destructive text-xs mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {fieldErrors.phone}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block font-medium text-foreground mb-2">
                      {t("contact.email")}
                    </label>
                    <div className="relative">
                      <Input
                        type="email"
                        autoComplete="email"
                        placeholder={t("contact.emailPlaceholder")}
                        className={`bg-transparent border-border pr-9 ${
                          fieldErrors.email ? "border-destructive focus-visible:ring-destructive" : ""
                        }`}
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                        aria-invalid={Boolean(fieldErrors.email)}
                      />
                      {formData.email.trim() && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim()) && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 absolute right-3 top-1/2 -translate-y-1/2" />
                      )}
                    </div>
                    {emailSuggestions.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim()) && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {emailSuggestions.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => {
                              setFormData((prev) => ({ ...prev, email: s }));
                              setTouched((prev) => ({ ...prev, email: true }));
                            }}
                            className="text-[11px] px-2.5 py-1 rounded-full bg-primary/10 hover:bg-primary/20 text-primary transition-colors inline-flex items-center gap-1"
                          >
                            <Sparkles className="w-2.5 h-2.5" />
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                    {fieldErrors.email && (
                      <p className="text-destructive text-xs mt-1 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {fieldErrors.email}
                      </p>
                    )}
                  </div>

                  {!quoteData && !planData && (
                    <>
                      <div>
                        <label className="block font-medium text-foreground mb-2">
                          {t("contact.desiredService")}
                        </label>
                        <Select
                          value={formData.service}
                          onValueChange={(value) => setFormData({ ...formData, service: value })}
                        >
                          <SelectTrigger className="bg-transparent border-border">
                            <SelectValue placeholder={t("contact.chooseServicePlaceholder")} />
                          </SelectTrigger>
                          <SelectContent>
                            {services.map((service) => (
                              <SelectItem key={service.slug} value={service.slug}>
                                {t(`services.items.${service.slug}.title`)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Affichage conditionnel dès qu'un service est sélectionné */}
                      {formData.service && (
                        <div className="grid sm:grid-cols-2 gap-4 p-4 rounded-xl bg-background/70 border border-border/70 animate-in fade-in-0 slide-in-from-top-1 duration-200">
                          <div>
                            <label className="block text-xs font-semibold text-muted-foreground mb-1.5">
                              Budget envisagé
                            </label>
                            <Select
                              value={formData.budgetRange}
                              onValueChange={(value) => setFormData({ ...formData, budgetRange: value })}
                            >
                              <SelectTrigger className="bg-background h-9 text-xs">
                                <SelectValue placeholder="Sélectionner une tranche" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="< 300 000 FCFA">Moins de 300 000 FCFA</SelectItem>
                                <SelectItem value="300k – 1M FCFA">300 000 – 1 000 000 FCFA</SelectItem>
                                <SelectItem value="1M – 3M FCFA">1 000 000 – 3 000 000 FCFA</SelectItem>
                                <SelectItem value="> 3M FCFA">Plus de 3 000 000 FCFA</SelectItem>
                                <SelectItem value="À définir ensemble">À définir ensemble</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-muted-foreground mb-1.5">
                              Délai souhaité
                            </label>
                            <Select
                              value={formData.timeline}
                              onValueChange={(value) => setFormData({ ...formData, timeline: value })}
                            >
                              <SelectTrigger className="bg-background h-9 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="urgent">Urgent (&lt; 2 semaines)</SelectItem>
                                <SelectItem value="normal">Normal (1 à 2 mois)</SelectItem>
                                <SelectItem value="flexible">Flexible</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block font-medium text-foreground">
                        {quoteData || planData ? t("contact.additionalNotes") : t("contact.message")}
                      </label>
                      <span className="text-xs text-muted-foreground">
                        {formData.notes.length} caractères
                      </span>
                    </div>
                    <Textarea
                      placeholder={t("contact.messagePlaceholder")}
                      className="bg-transparent border-border min-h-[120px]"
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    />
                    {!formData.notes.trim() && (
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {quickNoteSuggestions.map((suggestion) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => setFormData((prev) => ({ ...prev, notes: suggestion }))}
                            className="text-[11px] px-2.5 py-1 rounded-full bg-background hover:bg-primary/10 text-muted-foreground hover:text-primary border border-border transition-colors"
                          >
                            + {suggestion}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Indicateur auto-calculé du délai de prise en charge */}
                  <div className={`text-xs font-medium px-3 py-2 rounded-xl border flex items-center gap-2 ${autoResponseMeta.tone}`}>
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{autoResponseMeta.label}</span>
                  </div>

                  <Button
                    type="submit"
                    className="w-full bg-primary hover:text-accent/80 text-primary-foreground py-6"
                    disabled={isSubmitting}
                  >
                    {isSubmitting
                      ? t("contact.sending")
                      : quoteData
                        ? t("contact.sendQuoteRequest")
                        : planData
                          ? t("contact.sendRequest")
                          : t("contact.send")}
                  </Button>
                </form>
              </div>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* Contact Info Cards */}
      <section className="pb-20 px-4">
        <div className="container-custom section-padding">
          <FadeIn>
            <div className="grid md:grid-cols-3 gap-6">
              {contactInfo.map((info, index) => (
                <div
                  key={index}
                  className="bg-muted rounded-2xl p-6"
                >
                  <div className="w-12 h-12 rounded-full bg-accent flex items-center justify-center mb-4">
                    <info.icon className="w-5 h-5 text-primary" />
                  </div>
                  <h3 className="text-xl font-bold text-foreground mb-1">
                    {info.title}
                  </h3>
                  <p className="text-muted-foreground mb-2">
                    {info.description}
                  </p>
                  <a
                    href={info.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-primary hover:underline"
                  >
                    {info.value}
                  </a>
                </div>
              ))}
            </div>
          </FadeIn>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Contact;
