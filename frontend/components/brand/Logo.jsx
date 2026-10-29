import Link from "next/link";

// DesoFlow mark: a serif "D" with a length of fabric draping from its bowl.
// The letter follows the text colour, so it works on light and dark grounds.
export function LogoMark({ size = 36, animated = false, className = "" }) {
  return (
    <svg
      className={`logo-svg ${animated ? "lm-anim" : ""} ${className}`}
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      focusable="false"
    >
      <path className="lm-d" d="M12 12h30c20 0 34 9 38 24 2 7 0 14-4 19l-8-6c2-3 3-7 2-11-3-9-12-14-26-14h-4v54h9v7H12v-7h8V19h-8z" />
      <path className="lm-f1" d="M68 37C61 48 55 58 45 70 35 82 22 88 9 91c10 4 20 0 29 4 7 3 14 2 21-1 1-17 5-37 9-57z" />
      <path className="lm-f3" d="M67 37c6 12 10 24 17 36 4 8 8 15 13 19-6 4-13 1-19 4-2 0-3 0-5-1-1-20-3-40-6-58z" />
      <path className="lm-f2" d="M68 37C65 56 61 76 57 94c6 3 13 3 19 1-1-19-3-39-8-58z" />
      <path className="lm-spark" d="M88 14l2.2 5.8L96 22l-5.8 2.2L88 30l-2.2-5.8L80 22l5.8-2.2z" />
    </svg>
  );
}

export default function Logo({ href = "/", size = 34, showWord = true, light = false }) {
  return (
    <Link href={href} className={`logo ${light ? "logo-light" : ""}`} aria-label="DesoFlow home">
      <LogoMark size={size} />
      {showWord ? <span className="logo-word">DesoFlow</span> : null}
    </Link>
  );
}
