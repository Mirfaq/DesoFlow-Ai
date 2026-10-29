import Link from "next/link";
import { photo } from "@/data/media";
import { routes } from "@/content/site";

export default function Cta() {
  return (
    <section className="wrap cta-wrap">
      <div className="cta">
        <div className="cta-copy">
          <h2>Know the outfit before you cut the cloth.</h2>
          <p>Create a free account and design your first outfit in a few minutes.</p>
          <div className="hero-cta">
            <Link href={routes.signUp} className="btn btn-accent btn-lg btn-arrow">
              Create your account
            </Link>
            <Link href={routes.signIn} className="btn btn-outline-light btn-lg">
              Sign in
            </Link>
          </div>
        </div>
        <figure className="cta-img" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.modelBride(800)} alt="" loading="lazy" />
        </figure>
      </div>
    </section>
  );
}
