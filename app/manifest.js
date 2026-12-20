export default function manifest() {
  return {
    name: "NoorWave — Live Global Tasbih Map",
    short_name: "NoorWave",
    description: "Silent global tasbih map with zero chat and zero accounts.",
    start_url: "/",
    display: "standalone",
    background_color: "#04110e",
    theme_color: "#04110e",
    orientation: "portrait",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any"
      }
    ]
  };
}
