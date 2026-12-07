import type { ImgHTMLAttributes } from "react";

import emblemAvif from "../assets/nexora-emblem.avif";
import emblemWebp from "../assets/nexora-emblem.webp";
import iconAvif from "../assets/nexora-icon.avif";
import iconWebp from "../assets/nexora-icon.webp";
import logoAvif from "../assets/nexora-logo.avif";
import logoWebp from "../assets/nexora-logo.webp";
import wordmarkDarkAvif from "../assets/nexora-wordmark-dark.avif";
import wordmarkDarkWebp from "../assets/nexora-wordmark-dark.webp";

type BrandImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "width" | "height">;

interface AssetSpec {
  avif: string;
  webp: string;
  width: number;
  height: number;
  defaultAlt: string;
}

function BrandPicture({ spec, alt, decoding = "async", ...rest }: { spec: AssetSpec } & BrandImageProps) {
  const resolvedAlt = alt ?? spec.defaultAlt;
  return (
    <picture style={{ display: "contents" }}>
      <source srcSet={spec.avif} type="image/avif" />
      <img
        src={spec.webp}
        width={spec.width}
        height={spec.height}
        alt={resolvedAlt}
        aria-hidden={resolvedAlt === "" ? true : undefined}
        decoding={decoding}
        {...rest}
      />
    </picture>
  );
}

const EMBLEM: AssetSpec = { avif: emblemAvif, webp: emblemWebp, width: 264, height: 360, defaultAlt: "" };
const LOGO: AssetSpec = { avif: logoAvif, webp: logoWebp, width: 992, height: 260, defaultAlt: "Nexora" };
const ICON: AssetSpec = { avif: iconAvif, webp: iconWebp, width: 256, height: 256, defaultAlt: "" };
const WORDMARK_DARK: AssetSpec = { avif: wordmarkDarkAvif, webp: wordmarkDarkWebp, width: 815, height: 96, defaultAlt: "Nexora" };

/** Transparent Nexora N + 3-tower emblem for dark sidebars, mockups and watermarks. */
export function BrandEmblem(props: BrandImageProps) {
  return <BrandPicture spec={EMBLEM} {...props} />;
}

/** Transparent horizontal lockup (emblem + white NEXORA wordmark) for dark headers and footers. */
export function BrandLogo(props: BrandImageProps) {
  return <BrandPicture spec={LOGO} {...props} />;
}

/** High-contrast navy square icon badge for light headers, modals and compact toolbars. */
export function BrandIcon(props: BrandImageProps) {
  return <BrandPicture spec={ICON} {...props} />;
}

/** Dark-navy NEXORA wordmark for light surfaces such as the public navigation bar. */
export function BrandWordmarkDark(props: BrandImageProps) {
  return <BrandPicture spec={WORDMARK_DARK} {...props} />;
}
