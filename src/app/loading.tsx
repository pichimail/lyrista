export default function Loading() {
  return (
    <div className="bg-crimson-tex flex min-h-[60svh] items-center justify-center text-cream-100" aria-busy="true" aria-label="Loading">
      <span className="font-mono text-eyebrow uppercase text-cream-100/60">Loading</span>
    </div>
  );
}
