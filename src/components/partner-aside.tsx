import type { ReactNode } from "react";

/** A compact partner row that sits after the aisle's own listings. */
export function PartnerAside({ children }: { children: ReactNode }) {
  return (
    <section className="partner-spot partner-spot-compact ap-shell">
      <ul className="partner-spot-list">{children}</ul>
    </section>
  );
}
