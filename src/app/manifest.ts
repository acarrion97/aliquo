import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ALIQUO — Gestion residencial",
    short_name: "ALIQUO",
    description: "Plataforma de gestion de comunidades residenciales",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#F8FAF7",
    theme_color: "#053E34",
    lang: "es",
    icons: [
      {
        src: "/aliquo-icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
