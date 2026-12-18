"use client";
import { Landing } from "./landing";
import { usePortal } from "@/components/portal";
export default function Home() {
  const { start } = usePortal();
  return <Landing start={start} />;
}
