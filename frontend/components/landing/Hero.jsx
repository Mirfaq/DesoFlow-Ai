import Link from "next/link";
import AutoVideo from "@/components/ui/AutoVideo";
import { photo, video } from "@/data/media";
import { routes } from "@/content/site";

export default function Hero() {
  return (
    <section className="hero" id="top">
      <div className="wrap hero-in">
        <div className="hero-copy">
          <p className="kicker hz" style={{ "--d": 0 }}>
            Fashion design studio
          </p>
          <h1 className="hz" style={{ "--d": 1 }}>
            Design your outfit
            <br />
            before the first stitch.
          </h1>
          <p className="hero-sub hz" style={{ "--d": 2 }}>
            Upload your unstitched fabric, see it stitched by AI, refine every detail on the canvas and try it on before you visit the
            tailor.
          </p>
          <div className="hero-cta hz" style={{ "--d": 3 }}>
            <Link href={routes.signUp} className="btn btn-dark btn-lg btn-arrow">
              Start designing
            </Link>
            <a href="#how" className="btn btn-ghost btn-lg">
              See how it works
            </a>
          </div>
          <ul className="hero-facts hz" style={{ "--d": 4 }}>
            <li>Free to start</li>
            <li>Works with your own fabric</li>
            <li>No measurements needed</li>
          </ul>
        </div>

        <div className="hero-media" aria-hidden="true">
          <figure className="hm hm-a hz-img" style={{ "--d": 1 }}>
            <AutoVideo clip={video.tailorHands} controls={false} />
          </figure>
          <figure className="hm hm-b hz-img" style={{ "--d": 3 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="kb" src={photo.modelRed(700)} alt="" />
          </figure>
          <figure className="hm hm-c hz-img" style={{ "--d": 4 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="kb kb-rev" src={photo.swatchHands(600)} alt="" />
          </figure>
        </div>
      </div>
    </section>
  );
}
