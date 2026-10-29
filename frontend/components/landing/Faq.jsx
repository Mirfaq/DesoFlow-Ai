import { faqs } from "@/content/site";

export default function Faq() {
  return (
    <section className="sec" id="faq">
      <div className="wrap wrap-narrow">
        <header className="sec-h">
          <p className="kicker">FAQ</p>
          <h2>Questions, answered.</h2>
        </header>
        <div className="faq">
          {faqs.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
