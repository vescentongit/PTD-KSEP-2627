"use client";
import { usePortal } from "@/components/portal";
import { KajasepList } from "./KajasepList";
export default function Kajasep() {
  const { data } = usePortal();
  return (
    <>
      <h2 className="">Choose your Kakak Jaket KSEP!</h2>
      <KajasepList
        key={data.me?.id + "-" + data.entries?.length}
        cards={data.cards ?? []}
        open={!!data.open}
      />
    </>
  );
}
