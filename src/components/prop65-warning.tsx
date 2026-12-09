import { PROP65_SYMBOL_ALT, PROP65_SYMBOL_PATH, PROP65_URL_LABEL, PROP65_WARNING_BEFORE_URL, PROP65_WARNING_HREF } from "@/lib/prop65-warning";

const SIGNAL = "WARNING:";

export function Prop65Warning() {
  const body = PROP65_WARNING_BEFORE_URL.slice(SIGNAL.length);
  return (
    <p className="prop65-warning">
      {/* The symbol file is the OEHHA asset. next/image would reprocess it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="prop65-symbol"
        src={PROP65_SYMBOL_PATH}
        alt={PROP65_SYMBOL_ALT}
        width={100}
        height={90}
      />
      <strong>{SIGNAL}</strong>
      {body}
      <span className="prop65-url">
        <a href={PROP65_WARNING_HREF}>{PROP65_URL_LABEL}</a>.
      </span>
    </p>
  );
}
