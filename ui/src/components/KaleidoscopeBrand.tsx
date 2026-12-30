import { cn } from "@/lib/utils";
/** Original optical-prism glyph, purely visual. */
export function KaleidoscopeMark({ className }: { className?: string }) {
  return <img src="/kaleidoscope.svg" alt="" aria-hidden="true" className={cn("size-8 shrink-0 select-none", className)} />;
}
export function KaleidoscopeBrand({ className }: { className?: string }) {
  return <div className={cn("flex items-center gap-2.5", className)}>
    <KaleidoscopeMark />
    <span className="text-lg font-semibold tracking-[-0.04em] leading-none">Kaleidoscope</span>
  </div>;
}
export function KaleidoscopeArtwork() {
  return <div className="kaleidoscope-artwork h-full w-full flex items-center justify-center" aria-hidden="true">
    <div className="kaleidoscope-artwork-orbit">
      <div className="kaleidoscope-artwork-orbit-inner" />
      <KaleidoscopeMark className="kaleidoscope-artwork-mark" />
    </div>
  </div>;
}
