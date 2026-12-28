export function Indicator({ className }: { group: string; className: string }) {
  return <span aria-hidden className={'pointer-events-none absolute inset-0 -z-10 rounded-[inherit] ' + className} />;
}
