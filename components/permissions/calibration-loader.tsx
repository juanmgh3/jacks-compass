import Image from "next/image";

const LOADER_SIZE_PX = 192;

export function CalibrationLoader() {
  return (
    <Image
      aria-hidden="true"
      src="/logo.svg"
      alt=""
      width={LOADER_SIZE_PX}
      height={LOADER_SIZE_PX}
      priority
      className="loader-respiracion motion-reduce:animate-none"
    />
  );
}
