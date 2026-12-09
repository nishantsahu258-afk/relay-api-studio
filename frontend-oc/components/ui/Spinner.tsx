import { cx } from "@/lib/cx";

export function Spinner({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx("spin inline-block shrink-0", className)}
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        border: "1.5px solid currentColor",
        borderTopColor: "transparent",
        borderRightColor: "transparent",
        opacity: 0.9,
      }}
    />
  );
}
