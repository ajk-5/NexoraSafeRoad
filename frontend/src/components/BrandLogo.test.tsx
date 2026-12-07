import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BrandEmblem, BrandIcon, BrandLogo, BrandWordmarkDark } from "./BrandLogo";

describe("BrandLogo variants", () => {
  it("renders AVIF <source> with WebP <img> fallback and accessible alt text", () => {
    const { container } = render(
      <div>
        <BrandLogo className="login-logo" />
        <BrandWordmarkDark className="nav-wordmark" alt="Nexora Home" />
        <BrandEmblem className="brand-mark" />
        <BrandIcon className="mobile-brand-mark" />
      </div>,
    );

    const sources = container.querySelectorAll('picture > source[type="image/avif"]');
    expect(sources).toHaveLength(4);
    for (const source of sources) {
      expect(source.getAttribute("srcset")).toMatch(/\.avif$/);
    }

    const logo = screen.getByRole("img", { name: "Nexora" });
    expect(logo.getAttribute("src")).toMatch(/\.webp$/);
    expect(logo.getAttribute("width")).toBe("992");
    expect(logo.getAttribute("height")).toBe("260");

    const wordmark = screen.getByRole("img", { name: "Nexora Home" });
    expect(wordmark.getAttribute("src")).toMatch(/\.webp$/);

    const decorative = container.querySelectorAll('img[aria-hidden="true"]');
    expect(decorative).toHaveLength(2);
  });
});
