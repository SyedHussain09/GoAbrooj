import Image from "next/image";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={compact ? "brand-mark brand-mark-compact" : "brand-mark"}
      aria-label="GoAbrooj"
    >
      <span className="brand-symbol" aria-hidden="true">
        <Image
          src="/brand/goabrooj-mark-192.png"
          alt=""
          width={192}
          height={192}
          sizes={compact ? "46px" : "38px"}
        />
      </span>
      {!compact && (
        <span className="brand-name">
          Go<span>Abrooj</span>
        </span>
      )}
    </span>
  );
}
