// Marketing copy and navigation. Edit text here without touching components.

export const routes = {
  signUp: "/signup",
  signIn: "/login",
};

// What DesoFlow is designed for. Shown in the slow rotating ring on the landing page.
export const ringItems = ["Eid suits", "Wedding wear", "Lawn", "Chiffon", "Organza", "Velvet", "Festive kameez", "Everyday kurti"];

// Add { name, href } entries here when the real profiles exist. Empty list hides the buttons.
export const socials = [];

export const occasions = [
  {
    id: "casual",
    label: "Everyday",
    photo: "modelGarden",
    line: "Light, easy and quietly finished. Clean necklines, tonal lace, a single trim.",
  },
  {
    id: "festive",
    label: "Festive",
    photo: "modelRed",
    line: "Eid and mehndi nights. Pearls at the neckline, zari at the hem, colour that carries.",
  },
  {
    id: "wedding",
    label: "Wedding",
    photo: "modelBride",
    line: "Heavier work, more drama. Appliqué, tassels and borders layered with intent.",
  },
  {
    id: "formal",
    label: "Formal",
    photo: "modelBlack",
    line: "Sharp lines and restraint. A contrast border or a row of buttons does the talking.",
  },
];

export const footerColumns = [
  {
    h: "Product",
    links: [
      ["How it works", "/#how"],
      ["The studio", "/#studio"],
      ["Features", "/#features"],
      ["FAQ", "/#faq"],
    ],
  },
  {
    h: "Who it is for",
    links: [
      ["Individuals", "/#who"],
      ["Tailors and boutiques", "/#who"],
    ],
  },
  {
    h: "Account",
    links: [
      ["Create account", "/signup"],
      ["Sign in", "/login"],
    ],
  },
  {
    h: "Legal",
    links: [
      ["Privacy policy", "/privacy"],
      ["Terms of use", "/terms"],
    ],
  },
];

export const navLinks = [
  { href: "#how", label: "How it works" },
  { href: "#studio", label: "The studio" },
  { href: "#features", label: "Features" },
  { href: "#who", label: "Who it's for" },
  { href: "#faq", label: "FAQ" },
];

export const steps = [
  {
    n: "01",
    title: "Upload your fabric",
    text: "Photograph the unstitched cloth you already own, or start from our fabric library. DesoFlow reads its colour and print so every outfit is designed around your fabric.",
    photo: "swatchHands",
  },
  {
    n: "02",
    title: "Describe the look",
    text: "Write the outfit you have in mind, add a reference photo and choose the occasion. DesoFlow's AI stitches your fabric into the finished outfit so you can see it.",
    photo: "sketches",
  },
  {
    n: "03",
    title: "Refine on the canvas",
    text: "Select a neckline, sleeve, hem or placket and change it in a click. Add laces, tassels, buttons and borders. Every change is saved as a version.",
    photo: "cutting",
  },
  {
    n: "04",
    title: "Preview and take it to your tailor",
    text: "Review the final design, try it over your own photo and export a design brief your tailor can follow.",
    photo: "modelPlum",
  },
];

export const features = [
  {
    icon: "fabric",
    title: "Your cloth, stitched by AI",
    text: "Upload unstitched fabric and see it as a finished outfit, with your actual colour and print carried through.",
  },
  {
    icon: "layers",
    title: "A real editing canvas",
    text: "Click any part of the garment to edit it. Undo, redo, zoom and compare versions side by side.",
  },
  {
    icon: "gem",
    title: "Embellishment catalogue",
    text: "Laces, tassels, pearls, borders and more, each a real product with a price and a link to buy it, placed exactly where you want.",
  },
  {
    icon: "wand",
    title: "Edit in plain language",
    text: "Type “deep V neckline with pearls” and watch the canvas update. No fashion vocabulary needed.",
  },
  {
    icon: "clock",
    title: "Every version kept",
    text: "Nothing is lost. Step back to any earlier iteration, or compare two directions before you decide.",
  },
  {
    icon: "camera",
    title: "Try it on",
    text: "Our AI try-on fits the finished outfit onto your own photo so you can judge the look before any cloth is cut.",
  },
];

export const audiences = [
  {
    title: "For customers",
    text: "Know what you want to stitch before you walk into the tailor's shop. Save designs into collections for Eid, weddings and everyday wear.",
    points: ["Use fabric you already own", "Compare concepts side by side", "Share a clear brief with your tailor"],
  },
  {
    title: "For tailors and boutiques",
    text: "Show customers the outfit before cutting cloth. Agreeing on a design up front means fewer revisions and fewer surprises.",
    points: ["Visual approval before cutting", "Embellishment list in every brief", "Version history for each client"],
  },
];

export const faqs = [
  {
    q: "Does DesoFlow replace my tailor?",
    a: "No. DesoFlow is a design and decision tool. It helps you decide what to stitch and gives your tailor a clear picture. It does not take measurements or replace professional tailoring.",
  },
  {
    q: "How accurate is the try-on?",
    a: "The try-on is AI-generated and helps you judge the overall look. It does not guarantee the exact appearance or fit of the final garment.",
  },
  {
    q: "Can I use my own fabric?",
    a: "Yes, that is the point. Upload a photo of your unstitched fabric and every design is rendered with it. You can also start from the built-in fabric library.",
  },
  {
    q: "Where do the embellishment suggestions come from?",
    a: "They are real products from a live seller, each with a photo, a price and a link to buy it, so you can order exactly what you saw on your design.",
  },
  {
    q: "Are my designs private?",
    a: "Yes. Your designs, collections and fabric photos are stored against your account and are only visible to you.",
  },
  {
    q: "Can I go back to an earlier design?",
    a: "Every iteration is saved as a version, so you can revisit and compare designs whenever you like.",
  },
];
