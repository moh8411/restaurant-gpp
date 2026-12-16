import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GPP Restaurant",
    short_name: "GPP",
    description: "Daily meal attendance and kitchen operations",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f5f6fa",
    theme_color: "#10253b",
    icons: [192, 512].map((size) => ({
      src: "/gpp-" + size + ".png",
      sizes: size + "x" + size,
      type: "image/png",
    })),
  };
}
