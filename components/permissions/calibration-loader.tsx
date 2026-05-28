import Image from "next/image";

const LOADER_SIZE_PX = 192;

export function CalibrationLoader() {
  return (
    <div
      aria-hidden="true"
      className="relative"
      style={{ width: LOADER_SIZE_PX, height: LOADER_SIZE_PX }}
    >
      <Image
        src="/logo.svg"
        alt=""
        width={LOADER_SIZE_PX}
        height={LOADER_SIZE_PX}
        priority
      />
      <svg
        viewBox="0 0 100 100"
        className="absolute inset-0 animate-[spin_1.2s_linear_infinite] motion-reduce:animate-none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <polygon
          points="50,8 46,52 54,52"
          fill="var(--north)"
          stroke="var(--north-deep)"
          strokeWidth="0.5"
          strokeLinejoin="round"
        />
        <circle cx="50" cy="50" r="2.5" fill="var(--north-deep)" />
      </svg>
    </div>
  );
}
