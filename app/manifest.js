export default function manifest() {
  return {
    name: "IkhfaWird",
    short_name: "IkhfaWird",
    description: "Quiet, anonymous, chat-free global tasbih.",
    start_url: "/",
    display: "standalone",
    background_color: "#07110e",
    theme_color: "#07110e",
    orientation: "portrait",
    icons: [
      {
        src: "/icon.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
