import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";

export const metadata = { title: "Privacy policy" };

export default function Page() {
  return (
    <>
      <Navbar />
      <main className="wrap wrap-narrow legal">
        <p className="kicker">Legal</p>
        <h1>Privacy policy</h1>
        <p className="legal-date">Last updated 10 November 2026</p>
        <h2>What we collect</h2>
        <p>
          Your name and email when you create an account, the fabric photos, reference photos and designs you create, and the photos you
          choose to use for try-on.
        </p>
        <h2>How it is used</h2>
        <p>
          Your content is stored against your account so you can come back to it, and is visible only to you. Fabric and reference photos
          are stored in private storage and shared through short-lived links.
        </p>
        <h2>AI processing</h2>
        <p>
          To make an AI render or a try-on, the relevant photos and your text description are sent to DesoFlow&apos;s own AI service, which
          runs open-source models. They are used to produce your image and are not used to train models or shared with third parties.
        </p>
        <h2>Newsletter</h2>
        <p>If you subscribe in the footer, we store your email only to send product updates. Ask us to remove it at any time.</p>
        <h2>Your choices</h2>
        <p>
          You can delete any design, collection or your whole workspace from Settings. Signing out removes the session from the browser.
        </p>
      </main>
      <Footer />
    </>
  );
}
