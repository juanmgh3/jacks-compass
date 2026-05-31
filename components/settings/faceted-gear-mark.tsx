import Image from "next/image";

type FacetedGearMarkProps = {
  size?: number;
};

// The faceted brass gear (public/jacks-gear.svg) — a distinct piece from the
// line affordance, the one place the brass mark lives large in the header. Fixed
// brass tones hold in both themes. Decorative: the adjacent "Settings" heading
// carries the meaning, so alt is empty. next/image auto-serves .svg unoptimized.
export function FacetedGearMark({ size = 44 }: FacetedGearMarkProps) {
  return (
    <Image
      src="/jacks-gear.svg"
      width={size}
      height={size}
      alt=""
      draggable={false}
      style={{ display: "block" }}
    />
  );
}
