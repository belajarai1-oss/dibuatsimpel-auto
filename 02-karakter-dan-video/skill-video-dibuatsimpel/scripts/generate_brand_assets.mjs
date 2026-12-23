/**
 * Generates crisp default 512x512 brand assets (avatar_aku.png & logo_aku.png)
 * in ~/.gemini/config/skills/video-dibuatsimpel/assets/brand/ using Chrome + HTML/Canvas.
 * The user can drop-in overwrite these files anytime with their own custom PNGs.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SKILL_DIR = path.resolve(__dirname, '..');
const BRAND_DIR = path.join(SKILL_DIR, 'assets', 'brand');
fs.mkdirSync(BRAND_DIR, { recursive: true });

const logoHtml = `<!DOCTYPE html><html><body style="margin:0;background:transparent;width:512px;height:512px;display:flex;align-items:center;justify-content:center;">
<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0F1C36"/>
      <stop offset="100%" stop-color="#192F57"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#2DD4BF"/>
      <stop offset="100%" stop-color="#14B8A6"/>
    </linearGradient>
  </defs>
  <rect x="24" y="24" width="464" height="464" rx="112" fill="url(#bg)" stroke="url(#accent)" stroke-width="16"/>
  <!-- Stylized Voxel Glasses + DS Spark emblem -->
  <rect x="114" y="176" width="122" height="92" rx="20" fill="#0A1224" stroke="#2DD4BF" stroke-width="14"/>
  <rect x="276" y="176" width="122" height="92" rx="20" fill="#0A1224" stroke="#2DD4BF" stroke-width="14"/>
  <rect x="234" y="210" width="44" height="22" rx="8" fill="#2DD4BF"/>
  <!-- Happy ^ ^ pixel eyes -->
  <path d="M148 232 L175 204 L202 232" fill="none" stroke="#FFFFFF" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M310 232 L337 204 L364 232" fill="none" stroke="#FFFFFF" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
  <!-- Clean smile -->
  <path d="M214 328 Q256 364 298 328" fill="none" stroke="#2DD4BF" stroke-width="18" stroke-linecap="round"/>
</svg></body></html>`;

const avatarHtml = `<!DOCTYPE html><html><body style="margin:0;background:transparent;width:512px;height:512px;display:flex;align-items:center;justify-content:center;">
<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="avbg" cx="50%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#1D355E"/>
      <stop offset="100%" stop-color="#0B1528"/>
    </radialGradient>
    <clipPath id="circ"><circle cx="256" cy="256" r="244"/></clipPath>
  </defs>
  <circle cx="256" cy="256" r="244" fill="url(#avbg)"/>
  <g clip-path="url(#circ)">
    <!-- Soft tosca halo -->
    <circle cx="256" cy="250" r="175" fill="#2DD4BF" opacity="0.16"/>
    <!-- Shoulders: Tosca Jacket + White Shirt + Navy Bag Strap -->
    <rect x="128" y="346" width="256" height="190" rx="28" fill="#22CBB7"/>
    <rect x="206" y="346" width="100" height="190" fill="#F8FAFC"/>
    <rect x="252" y="378" width="10" height="10" fill="#172544"/>
    <rect x="252" y="422" width="10" height="10" fill="#172544"/>
    <line x1="186" y1="342" x2="328" y2="510" stroke="#172544" stroke-width="24"/>
    <!-- Voxel Chibi Head -->
    <rect x="130" y="136" width="252" height="214" rx="18" fill="#FAE0C8"/>
    <!-- Dark Brown Side-Parted Hair -->
    <rect x="124" y="102" width="264" height="62" rx="14" fill="#44291A"/>
    <rect x="124" y="146" width="96" height="46" rx="6" fill="#44291A"/>
    <rect x="210" y="146" width="66" height="26" rx="4" fill="#44291A"/>
    <rect x="120" y="148" width="24" height="76" rx="6" fill="#341E12"/>
    <rect x="368" y="148" width="24" height="66" rx="6" fill="#341E12"/>
    <!-- Pink Blush -->
    <rect x="150" y="274" width="38" height="18" rx="4" fill="#F59EB0"/>
    <rect x="324" y="274" width="38" height="18" rx="4" fill="#F59EB0"/>
    <!-- Iconic Thick Black Glasses + ^ ^ Glowing Eyes -->
    <rect x="148" y="200" width="92" height="70" rx="10" fill="#111622"/>
    <rect x="272" y="200" width="92" height="70" rx="10" fill="#111622"/>
    <rect x="236" y="220" width="40" height="18" fill="#111622"/>
    <rect x="124" y="222" width="28" height="14" fill="#111622"/>
    <rect x="360" y="222" width="28" height="14" fill="#111622"/>
    <path d="M174 244 L194 222 L214 244" fill="none" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M298 244 L318 222 L338 244" fill="none" stroke="#FFFFFF" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
    <!-- Cute Smile -->
    <path d="M234 298 L234 310 L278 310 L278 298" fill="none" stroke="#1F2937" stroke-width="10" stroke-linecap="square"/>
  </g>
  <circle cx="256" cy="256" r="244" fill="none" stroke="#2DD4BF" stroke-width="14"/>
</svg></body></html>`;

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
  await page.setContent(logoHtml);
  await page.screenshot({ path: path.join(BRAND_DIR, 'logo_aku.png'), omitBackground: true });
  await page.setContent(avatarHtml);
  await page.screenshot({ path: path.join(BRAND_DIR, 'avatar_aku.png'), omitBackground: true });
  console.log('[BRAND] Generated logo_aku.png & avatar_aku.png in', BRAND_DIR);
} finally {
  await browser.close();
}
