import { lazy, Suspense } from "react";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import Footer from "@/components/Footer";

// Sections sous la ligne de flottaison chargées à la demande pour accélérer LCP/FCP
const Experience = lazy(() => import("@/components/Experience"));
const Services = lazy(() => import("@/components/Services"));
const FeaturedWorks = lazy(() => import("@/components/FeaturedWorks"));
const About = lazy(() => import("@/components/About"));
const Solutions = lazy(() => import("@/components/Solutions"));
const Testimonials = lazy(() => import("@/components/Testimonials"));
const Blog = lazy(() => import("@/components/Blog"));
const CTA = lazy(() => import("@/components/CTA"));

const Index = () => {
  return (
    <div className="min-h-screen">
      <Header isDark={true} />
      <main>
        <Hero />
        <Suspense fallback={<div className="min-h-[400px]" />}>
          <Experience />
          <Services />
          <FeaturedWorks />
          <About />
          <Solutions />
          <Testimonials />
          <Blog />
          <CTA />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
};

export default Index;
