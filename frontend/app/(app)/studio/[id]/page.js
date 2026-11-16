"use client";

import { useParams } from "next/navigation";
import StudioWorkspace from "@/components/studio/StudioWorkspace";

export default function StudioProjectPage() {
  const { id } = useParams();
  return <StudioWorkspace id={id} />;
}
