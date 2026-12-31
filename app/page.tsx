import HeroV2 from "@/components/landing/v2/HeroV2";
import LeakCalculator from "@/components/landing/v2/LeakCalculator";
import HowItWorks from "@/components/landing/v2/HowItWorks";
import TrustRow from "@/components/landing/v2/TrustRow";
import FeatureBento from "@/components/landing/v2/FeatureBento";
import PricingTeaser from "@/components/landing/v2/PricingTeaser";
import FinalCtaV2 from "@/components/landing/v2/FinalCtaV2";
import StickyCta from "@/components/landing/v2/StickyCta";
import Faq from "@/components/landing/Faq";
import Footer from "@/components/landing/Footer";
import AccountDeletedNotice from "@/components/landing/AccountDeletedNotice";
import { Suspense } from "react";
import ClearPrivateCache from "@/components/pwa/ClearPrivateCache";

/**
 * Portada (orientada a registro): problema → calculadora de gastos hormiga → funciones → 3 pasos →
 * precio con la semana gratis sin tarjeta → confianza → preguntas → llamado final, con barra fija
 * de registro en el celular.
 * La v1 (Hero, Stats, Showcase, Benefits, CtaFinal) sigue en components/landing.
 */
export default function Home() {
  return (
    <main className="flex flex-col min-h-screen">
      <Suspense fallback={null}>
        <AccountDeletedNotice />
      </Suspense>
      <ClearPrivateCache />
      <HeroV2 />
      <LeakCalculator />
      <FeatureBento />
      <HowItWorks />
      <PricingTeaser />
      <TrustRow />
      <Faq />
      <FinalCtaV2 />
      <Footer />
      <StickyCta />
    </main>
  );
}
