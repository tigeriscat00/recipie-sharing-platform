import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Foodstagram",
    short_name: "Foodstagram",
    description:
      "A social platform to share recipes, cooking tutorials, and food videos.",
    start_url: "/foodstagram",
    display: "standalone",
    background_color: "#111827",
    theme_color: "#f97316",
    icons: [
      {
        src: "/globe.svg",
        sizes: "192x192",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/globe.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
