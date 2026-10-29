import Link from "next/link";
import Reveal from "@/components/ui/Reveal";
import { CATALOGUE, itemImage, kindLabel } from "@/data/catalogue";
import { routes } from "@/content/site";

// A taste of the real catalogue: live products with their own photos and prices.
const PICK = ["border", "pearl", "tassel", "lace", "sequin", "embroidery", "button", "border"];

export default function Trims() {
  const used = new Set();
  const items = PICK.map((k, i) => {
    const pool = CATALOGUE.filter((c) => c.kind === k && !used.has(c.id));
    const it = pool[i > 3 ? 1 : 0] || pool[0];
    if (it) used.add(it.id);
    return it;
  }).filter(Boolean);

  return (
    <section className="sec sec-tint" id="trims">
      <div className="wrap">
        <Reveal as="header" className="sec-h sec-h-c">
          <p className="kicker">Embellishment catalogue</p>
          <h2>Real trims, real prices.</h2>
          <p className="sec-sub">
            Every item is a live product from a working seller. Place it on your design, then buy exactly what you saw.
          </p>
        </Reveal>
        <div className="trims">
          {items.map((it, i) => (
            <Reveal key={it.id} delay={(i % 4) * 80} className="trim">
              <div className="trim-img">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={itemImage(it, 520)} alt={it.name} loading="lazy" />
              </div>
              <div className="trim-body">
                <span>{kindLabel(it.kind)}</span>
                <b>{it.name}</b>
                <small>
                  ₹{it.price} · {it.unit}
                </small>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal className="trims-cta">
          <Link href={routes.signUp} className="btn btn-dark btn-lg btn-arrow">
            Browse all {CATALOGUE.length} trims
          </Link>
        </Reveal>
      </div>
    </section>
  );
}
