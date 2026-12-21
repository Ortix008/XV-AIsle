/** Server-only canvas. Motion is CSS; this markup adds no client JS. */
export function LivingNightCanvas() {
  return (
    <div className="living-night" aria-hidden="true">
      <div className="living-night-grid" />
      <div className="living-night-floor" />
      <span className="living-night-orb living-night-orb-a" />
      <span className="living-night-orb living-night-orb-b" />
      <span className="living-night-orb living-night-orb-c" />
    </div>
  );
}
