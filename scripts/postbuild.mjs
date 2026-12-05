import { mkdir } from "node:fs/promises";
import sharp from "sharp";

await mkdir("bundle/assets", { recursive: true });
await mkdir("listing-assets", { recursive: true });

await sharp("src/assets/hindibuddy-logo.jpg")
  .resize(512, 512, { fit: "contain", background: { r: 248, g: 245, b: 238, alpha: 1 } })
  .png()
  .toFile("listing-assets/hindibuddy-logo.png");

await sharp("src/assets/hindibuddy-logo.jpg")
  .resize(256, 256, { fit: "contain", background: { r: 248, g: 245, b: 238, alpha: 1 } })
  .png()
  .toFile("bundle/assets/logo.png");

console.log("Postbuild: generated listing-assets/hindibuddy-logo.png and bundle/assets/logo.png");
