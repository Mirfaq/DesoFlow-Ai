// Photography used across the site. All images are from Unsplash (free to use under the
// Unsplash licence) and are served from its CDN, so nothing needs to be stored in /public.
// To swap one, change the photo id here and every page picks it up.

const img = (id, w = 900, extra = "") => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75${extra}`;

const IDS = {
  // models wearing South Asian outfits
  modelRed: "1733470381571-c3d082e68457",
  modelPlum: "1705920824583-0e783235394d",
  modelWall: "1733731402869-57e0cce24aea",
  modelBride: "1747847471517-952a3eb93a89",
  modelYellow: "1701252072712-e939599623f2",
  modelGarden: "1733470324488-d0e10d014d80",
  modelBlack: "1704119142483-1269733bcedb",
  modelStairs: "1733209590486-4ed0bfcbc52a",
  // process
  cutting: "1764298493231-59ae059cdc7e",
  sketches: "1557777586-f6682739fcf3",
  swatchTable: "1770970831074-6e88b6cc260b",
  swatchHands: "1781888699751-15f2b304693c",
  embroidery: "1771409046893-d5c43a196743",
  fabricMarket: "1776539788649-365595327e68",
  silkWhite: "1606259458027-54d2a728b6ab",
};

export const photo = Object.fromEntries(Object.entries(IDS).map(([k, id]) => [k, (w, extra) => img(id, w, extra)]));
export const photoUrl = (key, w) => photo[key](w);
export { img as unsplash };

// Stock footage from Mixkit (free under the Mixkit licence), streamed from its CDN.
const clip = (id) => ({
  src: `https://assets.mixkit.co/videos/${id}/${id}-720.mp4`,
  poster: `https://assets.mixkit.co/videos/${id}/${id}-thumb-720-0.jpg`,
});
export const video = {
  tailorHands: clip(12522), // hands of a tailor sewing a dress
  designer: clip(45750), // fashion designer working on a piece
  fabrics: clip(15082), // choosing different fabrics
  cutting: clip(11698), // cutting fabric
  machine: clip(45527), // sewing machine, slow motion
  detail: clip(11696), // sewing seen in detail
};

// Credit line shown in the footer.
export const photoCredit = "Photography via Unsplash · Footage via Mixkit";
