import Icon from "@/components/ui/Icon";
import Reveal from "@/components/ui/Reveal";
import { features } from "@/content/site";

export default function Features() {
  return (
    <section className="sec" id="features">
      <div className="wrap">
        <Reveal as="header" className="sec-h">
          <p className="kicker">Features</p>
          <h2>Everything you need to decide with confidence.</h2>
        </Reveal>
        <ul className="feat">
          {features.map((f, i) => (
            <Reveal as="li" key={f.title} delay={(i % 3) * 90}>
              <span className="feat-ic">
                <Icon name={f.icon} size={20} />
              </span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
