import Hero from "@/components/landing/Hero";
import Benefits from "@/components/landing/Benefits";
import Stats from "@/components/landing/Stats";
import Showcase from "@/components/landing/Showcase";
import Faq from "@/components/landing/Faq";
import CtaFinal from "@/components/landing/CtaFinal";
import Footer from "@/components/landing/Footer";
import AccountDeletedNotice from "@/components/landing/AccountDeletedNotice";
import { Suspense } from "react";
import ClearPrivateCache from "@/components/pwa/ClearPrivateCache";

export default function Home() {
  return (
    <main className="flex flex-col min-h-screen">
      <Suspense fallback={null}>
        <AccountDeletedNotice />
      </Suspense>
      <ClearPrivateCache />
      <Hero />
      <Stats />
      <Showcase />
      <Benefits />
      <Faq />
      <CtaFinal />
      <Footer />
    </main>
  );
}
