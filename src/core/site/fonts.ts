import { IBM_Plex_Sans_Thai, Kanit, Noto_Sans_Thai, Prompt, Sarabun } from "next/font/google";

// Each font exposes a CSS variable on <html>; a school's site picks one via
// the .font-{key} class (globals.css). Only Sarabun (the default) is preloaded;
// browsers download the others only when a page actually uses them.
const sarabun = Sarabun({ subsets: ["thai", "latin"], weight: ["400", "600", "700"], variable: "--font-sarabun", display: "swap" });
const prompt = Prompt({ subsets: ["thai", "latin"], weight: ["400", "600", "700"], variable: "--font-prompt", display: "swap", preload: false });
const kanit = Kanit({ subsets: ["thai", "latin"], weight: ["400", "600", "700"], variable: "--font-kanit", display: "swap", preload: false });
const noto = Noto_Sans_Thai({ subsets: ["thai", "latin"], variable: "--font-noto", display: "swap", preload: false });
const plex = IBM_Plex_Sans_Thai({ subsets: ["thai", "latin"], weight: ["400", "600", "700"], variable: "--font-plex", display: "swap", preload: false });

export const fontVariables = [sarabun, prompt, kanit, noto, plex].map((f) => f.variable).join(" ");
