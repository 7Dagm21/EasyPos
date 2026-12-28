interface BrandProps {
  /** The version with white letters, for navy backgrounds. */
  isLight?: boolean;
}

/** The logo, cropped from the original to its edges. Smaller on phones, to leave room for the links. */
export function Brand({ isLight = false }: BrandProps) {
  return (
    <img
      src={isLight ? "/logo-light.png" : "/logo.png"}
      alt="EasyPOS"
      width={420}
      height={120}
      className="h-7 w-auto shrink-0 sm:h-9"
    />
  );
}
