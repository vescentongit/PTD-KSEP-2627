import { Footer } from "@/components/Footer";

import { ArrowRight, ChevronDown } from "lucide-react";

export function Landing({ start }: { start: () => void }) {
  return (
    <main>
      <section className="hero" id="home">
        <div className="sky" aria-hidden="true" />
        <div className="title">
          <div className="rose" aria-hidden="true" />
          <div className="eyebrow">
            Kelompok Studi Ekonomi & Pasar Modal ITB Presents
          </div>
          <h1>PTD KSEP 2026</h1>
          <div className="script">The Odyssey</div>
          <p className="tagline">
            Choose your KaJaSEP and <br className="narrow" />
            start your journey in KSEP ITB.
          </p>
          <button className="primary" onClick={start}>
            Find your KaJaSEP! <ArrowRight size={19} />
          </button>
        </div>
        <a className="scroll" href="#footer" aria-label="Scroll to the footer">
          <ChevronDown />
        </a>
      </section>
      <div className="meander" />

      <Footer />
    </main>
  );
}
