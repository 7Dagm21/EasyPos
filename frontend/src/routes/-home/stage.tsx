import { Reveal } from "@/components/reveal";
import { cn } from "@/lib/utils";

export interface Shot {
  src: string;
  width: number;
  height: number;
  /** Where it sits on the panel, and how wide it is. */
  className: string;
}

interface StageProps {
  /** Describes the whole picture. */
  alt: string;
  tone: "blue" | "green";
  /** From back to front. */
  shots: readonly Shot[];
}

const TONES = {
  blue: "bg-[radial-gradient(circle_at_20%_10%,#e4eeff,#b9d0f7)]",
  green: "bg-[radial-gradient(circle_at_80%_10%,#e2f8ea,#b4e6c7)]",
};

/** Close-ups of the app, which slide onto a colored panel one after another. Every panel has the same shape. */
export function Stage({ alt, tone, shots }: StageProps) {
  return (
    <div
      role="img"
      aria-label={alt}
      className={cn("relative aspect-[5/4] overflow-hidden rounded-3xl", TONES[tone])}
    >
      {shots.map(({ src, width, height, className }, index) => (
        <Reveal
          key={src}
          from={index % 2 === 0 ? "left" : "right"}
          delay={index * 180}
          className={cn("absolute", className)}
        >
          <img
            src={src}
            width={width}
            height={height}
            alt=""
            loading="lazy"
            className="h-auto w-full rounded-xl shadow-[0_1.25rem_2.5rem_rgb(11_46_107/0.2)]"
          />
        </Reveal>
      ))}
    </div>
  );
}
