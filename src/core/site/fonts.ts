import { Anuphan, IBM_Plex_Sans_Thai, Kanit, Mali, Mitr, Noto_Sans_Thai, Prompt, Sarabun, Sriracha } from "next/font/google";

// Each font exposes a CSS variable on <html>; a school's site picks one via
// the .font-{key} class (globals.css). Only Sarabun (the default) is preloaded;
// browsers download the others only when a page actually uses them.
const sarabun = Sarabun({ subsets: ["thai", "latin"], weight: ["400", "600", "700"], variable: "--font-sarabun", display: "swap" });
const prompt = Prompt({ subsets: ["thai", "latin"], weight: ["400", "600", "700"], variable: "--font-prompt", display: "swap", preload: false });
const kanit = Kanit({ subsets: ["thai", "latin"], weight: ["400", "600", "700"], variable: "--font-kanit", display: "swap", preload: false });
const noto = Noto_Sans_Thai({ subsets: ["thai", "latin"], variable: "--font-noto", display: "swap", preload: false });
const plex = IBM_Plex_Sans_Thai({ subsets: ["thai", "latin"], weight: ["400", "600", "700"], variable: "--font-plex", display: "swap", preload: false });
const anuphan = Anuphan({ subsets: ["thai", "latin"], weight: ["400", "600", "700"], variable: "--font-anuphan", display: "swap", preload: false });
const mitr = Mitr({ subsets: ["thai", "latin"], weight: ["400", "600", "700"], variable: "--font-mitr", display: "swap", preload: false });
const mali = Mali({ subsets: ["thai", "latin"], weight: ["400", "600", "700"], variable: "--font-mali", display: "swap", preload: false });
const sriracha = Sriracha({ subsets: ["thai", "latin"], weight: ["400"], variable: "--font-sriracha", display: "swap", preload: false });

export const fontVariables = [sarabun, prompt, kanit, noto, plex, anuphan, mitr, mali, sriracha].map((f) => f.variable).join(" ");
