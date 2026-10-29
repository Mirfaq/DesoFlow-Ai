import AutoVideo from "@/components/ui/AutoVideo";
import Reveal from "@/components/ui/Reveal";
import { video } from "@/data/media";

// Cinematic band: the craft DesoFlow is built around.
export default function Film() {
  return (
    <section className="sec film" id="craft">
      <div className="wrap">
        <Reveal className="film-main">
          <AutoVideo clip={video.designer} label="A designer working on a garment" />
          <div className="film-cap">
            <p className="kicker">The craft</p>
            <h2>Made for the way clothes are really made.</h2>
            <p>Fabric chosen by hand, cut to a pattern, stitched by a tailor. DesoFlow puts the decision before the scissors.</p>
          </div>
        </Reveal>
        <div className="film-row">
          <Reveal delay={80} className="film-tile">
            <AutoVideo clip={video.fabrics} label="Choosing fabrics" />
            <span>Choose the cloth</span>
          </Reveal>
          <Reveal delay={160} className="film-tile">
            <AutoVideo clip={video.cutting} label="Cutting fabric" />
            <span>Plan the cut</span>
          </Reveal>
          <Reveal delay={240} className="film-tile">
            <AutoVideo clip={video.machine} label="Sewing machine in slow motion" />
            <span>Hand it to your tailor</span>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
