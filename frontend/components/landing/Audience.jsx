import Icon from "@/components/ui/Icon";
import Reveal from "@/components/ui/Reveal";
import { photo } from "@/data/media";
import { audiences } from "@/content/site";

const PHOTOS = ["modelStairs", "swatchTable"];

export default function Audience() {
  return (
    <section className="sec sec-tint" id="who">
      <div className="wrap">
        <header className="sec-h">
          <p className="kicker">Who it&apos;s for</p>
          <h2>Made for the people who wear it and the people who make it.</h2>
        </header>
        <div className="aud">
          {audiences.map((a, i) => (
            <Reveal as="article" key={a.title} delay={i * 110} className="aud-card">
              <figure>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo[PHOTOS[i]](900)} alt="" loading="lazy" />
              </figure>
              <div className="aud-body">
                <h3>{a.title}</h3>
                <p>{a.text}</p>
                <ul>
                  {a.points.map((p) => (
                    <li key={p}>
                      <Icon name="check" size={16} stroke={2.6} /> {p}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
