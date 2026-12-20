import type { ReactNode } from "react";

/** A compact partner row that sits after the aisle's own listings. */
export function PartnerAside({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <section className="partner-spot partner-spot-compact ap-shell">
      {note ? <p className="affiliate-note">{note}</p> : null}
      <ul className="partner-spot-list">{children}</ul>
    </section>
  );
}
