// Compares two designs and describes what changed in plain words.
// Used to batch canvas edits: the user changes as much as they like, then ONE AI render applies them all.
import { NECKLINES, SLEEVES, LENGTHS, HEMS, SILHOUETTES, labelOf } from "@/lib/garment";
import { getItem } from "@/data/catalogue";

const PLACE = { neckline: "neckline", sleeves: "sleeve cuffs", hem: "hem", front: "front centre", shoulders: "shoulders" };

function trimText(t) {
  const it = getItem(t.itemId);
  if (!it) return null;
  const kind =
    {
      lace: "lace trim",
      border: "zari border",
      tassel: "tassels or fringe",
      button: "buttons",
      pearl: "pearl beading",
      sequin: "sequin trim",
      embroidery: "appliqué patches",
    }[it.kind] || it.kind;
  return `${t.color} ${kind} (${it.name})`;
}

export function designChanges(before, after) {
  if (!before || !after) return [];
  const out = [];
  const pairs = [
    ["neckline", NECKLINES, "neckline", (v) => `${v} neckline`],
    ["sleeve", SLEEVES, "sleeves", (v) => `${v.toLowerCase()} sleeves`],
    ["length", LENGTHS, "length", (v) => `${v.toLowerCase()} length`],
    ["hem", HEMS, "hem", (v) => `${v.toLowerCase()} hem`],
    ["silhouette", SILHOUETTES, "silhouette", (v) => `${v.toLowerCase()} silhouette`],
  ];
  pairs.forEach(([key, list, name, phrase]) => {
    if (before[key] !== after[key])
      out.push({
        key,
        text: `Change the ${name} from ${labelOf(list, before[key]).toLowerCase()} to ${phrase(labelOf(list, after[key]))}`,
        label: `${name[0].toUpperCase() + name.slice(1)}: ${labelOf(list, after[key])}`,
      });
  });
  if (!!before.placket !== !!after.placket)
    out.push({
      key: "placket",
      text: after.placket ? "Add a front placket" : "Remove the front placket",
      label: after.placket ? "Front placket added" : "Front placket removed",
    });

  const was = {};
  (before.trims || []).forEach((t) => (was[t.placement] = t));
  const now = {};
  (after.trims || []).forEach((t) => (now[t.placement] = t));
  Object.keys({ ...was, ...now }).forEach((pl) => {
    const a = was[pl];
    const b = now[pl];
    const place = PLACE[pl] || pl;
    if (a && b && a.itemId === b.itemId && a.color === b.color) return;
    if (!a && b) out.push({ key: `trim-${pl}`, text: `Add ${trimText(b)} along the ${place}`, label: `Added to ${place}` });
    else if (a && !b) out.push({ key: `trim-${pl}`, text: `Remove the ${trimText(a)} from the ${place}`, label: `Removed from ${place}` });
    else out.push({ key: `trim-${pl}`, text: `Replace the ${place} trim with ${trimText(b)}`, label: `Changed ${place} trim` });
  });
  return out;
}
