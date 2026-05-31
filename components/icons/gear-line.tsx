// Monochrome line gear (prototype "Variant A", the locked affordance icon): a
// cog outline plus a four-sided diamond bore, both stroked in currentColor.
// Geometry on a 24px viewBox, 8 teeth, centre (12,12) — path data transcribed
// verbatim from the design prototype (gear-icons.jsx), do not redraw.
const GEAR_PATH =
  "M10.19 2.67 L13.81 2.67 L13.37 4.93 L16.03 6.03 L17.31 4.12 L19.88 6.69 " +
  "L17.97 7.97 L19.07 10.63 L21.33 10.19 L21.33 13.81 L19.07 13.37 L17.97 16.03 " +
  "L19.88 17.31 L17.31 19.88 L16.03 17.97 L13.37 19.07 L13.81 21.33 L10.19 21.33 " +
  "L10.63 19.07 L7.97 17.97 L6.69 19.88 L4.12 17.31 L6.03 16.03 L4.93 13.37 " +
  "L2.67 13.81 L2.67 10.19 L4.93 10.63 L6.03 7.97 L4.12 6.69 L6.69 4.12 " +
  "L7.97 6.03 L10.63 4.93 Z";
const DIAMOND_PATH = "M12 8.9 L15.1 12 L12 15.1 L8.9 12 Z";

type GearLineIconProps = {
  size?: number;
  title?: string;
};

export function GearLineIcon({ size = 22, title }: GearLineIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path d={GEAR_PATH} />
      <path d={DIAMOND_PATH} />
    </svg>
  );
}
