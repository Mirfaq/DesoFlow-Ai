import "@/styles/app.css";
import AuthFrame from "@/components/layout/AuthFrame";

export default function AuthLayout({ children }) {
  return <AuthFrame>{children}</AuthFrame>;
}
