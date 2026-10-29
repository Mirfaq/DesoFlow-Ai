import { Inter, Fraunces } from "next/font/google";
import "@/styles/base.css";
import { StoreProvider } from "@/lib/store";
import { ToastProvider } from "@/components/ui/Toast";

const ui = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const display = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", display: "swap", axes: ["opsz"] });

export const metadata = {
  title: {
    default: "DesoFlow | Design your outfit before the first stitch",
    template: "%s | DesoFlow",
  },
  description:
    "DesoFlow is a fashion design studio for unstitched fabric. Upload your cloth, explore outfit concepts, refine every detail on the canvas and preview the result before you visit the tailor.",
  applicationName: "DesoFlow",
};

export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#08131f" },
  ],
};

// Sets the saved (or system) theme before first paint so the page never flashes.
const themeScript = `(function(){try{var s=localStorage.getItem('desoflow.theme');var t=s||'light';document.documentElement.classList.add('js');document.documentElement.setAttribute('data-theme',t);document.documentElement.style.colorScheme=t;}catch(e){document.documentElement.setAttribute('data-theme','light');}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${ui.variable} ${display.variable}`} data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <StoreProvider>
          <ToastProvider>{children}</ToastProvider>
        </StoreProvider>
      </body>
    </html>
  );
}
