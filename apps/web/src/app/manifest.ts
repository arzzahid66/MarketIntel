import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MarketIntel — Market Intelligence Dashboard",
    short_name: "MarketIntel",
    description:
      "Big 7 ticker dashboard with directional signals, a categorised news feed, and an AI analyst.",
    start_url: "/",
    display: "standalone",
    background_color: "#fafaf8",
    theme_color: "#14161a",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
