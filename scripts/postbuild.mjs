import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

await mkdir("bundle/assets", { recursive: true });
await mkdir("listing-assets", { recursive: true });

const logo = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="114" fill="#2a2420"/>
  <path d="M108 140h296v184a40 40 0 0 1-40 40H234l-64 48v-48h-22a40 40 0 0 1-40-40z" fill="#f8f5ee" stroke="#df6b3c" stroke-width="14"/>
  <path d="M168 220h176M196 220v92M248 220v92M196 266c18-18 52-18 70 0" fill="none" stroke="#2a2420" stroke-width="20" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="322" cy="272" r="14" fill="#df6b3c"/>
</svg>`;

await writeFile("bundle/assets/favicon.svg", logo);
await sharp(Buffer.from(logo)).png().toFile("listing-assets/hindibuddy-logo.png");
console.log("Postbuild: generated bundle/assets/favicon.svg and listing-assets/hindibuddy-logo.png");
