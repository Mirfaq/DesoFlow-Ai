import Navbar from "@/components/landing/Navbar";
import Hero from "@/components/landing/Hero";
import Marquee from "@/components/landing/Marquee";
import Stats from "@/components/landing/Stats";
import Process from "@/components/landing/Process";
import BeforeAfter from "@/components/landing/BeforeAfter";
import Showcase from "@/components/landing/Showcase";
import Film from "@/components/landing/Film";
import Occasions from "@/components/landing/Occasions";
import Trims from "@/components/landing/Trims";
import Features from "@/components/landing/Features";
import Audience from "@/components/landing/Audience";
import PartnersRing from "@/components/landing/PartnersRing";
import Faq from "@/components/landing/Faq";
import Cta from "@/components/landing/Cta";
import Footer from "@/components/landing/Footer";

export default function Home() {
  return (
    <>
      <Navbar />
      <main>
        <Hero />
        <Marquee />
        <Stats />
        <Process />
        <BeforeAfter />
        <Showcase />
        <Film />
        <Occasions />
        <Trims />
        <Features />
        <Audience />
        <PartnersRing />
        <Faq />
        <Cta />
      </main>
      <Footer />
    </>
  );
}
