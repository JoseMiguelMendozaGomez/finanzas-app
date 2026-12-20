import Hero from "@/components/landing/Hero";
import Benefits from "@/components/landing/Benefits";
import Stats from "@/components/landing/Stats";
import CtaFinal from "@/components/landing/CtaFinal";
import Footer from "@/components/landing/Footer";
import AccountDeletedNotice from "@/components/landing/AccountDeletedNotice";
import { Suspense } from "react";

export default function Home() {
  return (
    <main className="flex flex-col min-h-screen">
      <Suspense fallback={null}>
        <AccountDeletedNotice />
      </Suspense>
      <Hero />
      <Stats />
      <Benefits />
      <CtaFinal />
      <Footer />
    </main>
  );
}
