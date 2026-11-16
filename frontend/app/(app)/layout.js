import "@/styles/app.css";
import "@/styles/studio.css";
import AppShell from "@/components/layout/AppShell";

export default function AppLayout({ children }) {
  return <AppShell>{children}</AppShell>;
}
