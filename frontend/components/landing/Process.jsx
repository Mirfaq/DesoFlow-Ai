import Reveal from "@/components/ui/Reveal";
import { photo } from "@/data/media";
import { steps } from "@/content/site";

export default function Process() {
  return (
    <section className="sec" id="how">
      <div className="wrap">
        <Reveal as="header" className="sec-h">
          <p className="kicker">How it works</p>
          <h2>From a roll of cloth to a finished design in four steps.</h2>
        </Reveal>
        <ol className="steps">
          {steps.map((s, i) => (
            <li key={s.n} className={`step ${i % 2 ? "step-r" : ""}`}>
              <Reveal className="step-copy">
                <span className="step-n">{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </Reveal>
              <Reveal as="figure" delay={120} className="step-img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo[s.photo](1000)} alt="" loading="lazy" />
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
