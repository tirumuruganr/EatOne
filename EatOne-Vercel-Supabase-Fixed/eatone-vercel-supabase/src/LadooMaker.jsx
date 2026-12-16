import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";

/* ------------------------------------------------------------------
   "Watch your ladoo come together" — one swipeable card per ladoo.
   Each card shows that ladoo's real ingredients (read from
   src/shared/catalog.js) flying in and rolling into a single ladoo.
   The Choco Hazelnut ladoo ends with a whole hazelnut pressed into
   the middle. Everything is drawn in code (no images to maintain):
   to change what a card shows, edit the product's `ingredients`
   text in catalog.js.
------------------------------------------------------------------- */

const GREEN = "#3F6D3E";
const DARK = "#2A2016";
const MUTED = "#2A201699";

// Turn the catalog's ingredient sentence into short names.
export function ingredientList(text) {
  return String(text || "")
    .replace(/\.$/, "")
    .split(",")
    .map((s) => s.replace(/\(.*?\)/g, "").trim())
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1));
}

// Which little drawing to use for an ingredient.
function kindOf(name) {
  const n = name.toLowerCase();
  const rules = [
    ["watermelon", "melon"], ["black sesame", "blacksesame"], ["sesame", "sesame"], ["flax", "flax"],
    ["pumpkin", "pumpkin"], ["sunflower", "sunflower"], ["poppy", "poppy"], ["aliv", "aliv"],
    ["fenugreek", "fenugreek"], ["almond", "almond"], ["cashew", "cashew"], ["pistachio", "pistachio"],
    ["walnut", "walnut"], ["hazelnut", "hazelnut"], ["brazil", "brazil"], ["date", "date"],
    ["raisin", "raisin"], ["makhana", "makhana"], ["fox nut", "makhana"], ["gond", "gond"],
    ["edible gum", "gond"], ["ghee", "ghee"], ["cocoa", "cocoa"], ["cardamom", "cardamom"],
    ["ginger", "ginger"], ["oat", "oats"], ["honey", "honey"], ["cinnamon", "ginger"],
  ];
  const hit = rules.find(([k]) => n.includes(k));
  return hit ? hit[1] : "other";
}

// Main colour of each ingredient, also used for the specks on the finished ladoo.
const SPECK = {
  melon: "#EFE6CF", sesame: "#F2E6C9", blacksesame: "#2B2522", flax: "#7A4A26", pumpkin: "#5F8A3A",
  sunflower: "#C9C2B0", poppy: "#F1EDE2", aliv: "#9B3D22", fenugreek: "#C9962E", almond: "#A3612F",
  cashew: "#EED7A8", pistachio: "#8DB255", walnut: "#8C5A2E", hazelnut: "#9B6335", brazil: "#C9AE84",
  date: "#5A2A1C", raisin: "#3A1F2B", makhana: "#FBF7EE", gond: "#F2D98A", ghee: "#F2B92E",
  cocoa: "#3B2316", cardamom: "#9DB26A", ginger: "#D9B27A", oats: "#E8C98E", honey: "#E3A73A", other: "#C9A36A",
};

function Seeds({ c, stroke = "#00000022", r = 3.2, shape = "oval" }) {
  const pts = [[-6, -3], [5, -5], [0, 5], [7, 4], [-6, 6]];
  return (
    <g>
      {pts.map(([x, y], i) =>
        shape === "round" ? (
          <circle key={i} cx={x} cy={y} r={r * 0.75} fill={c} stroke={stroke} strokeWidth="0.8" />
        ) : (
          <ellipse key={i} cx={x} cy={y} rx={r * 1.25} ry={r * 0.8} transform={`rotate(${i * 47} ${x} ${y})`} fill={c} stroke={stroke} strokeWidth="0.8" />
        )
      )}
    </g>
  );
}

// 36×36 drawing of one ingredient, centred on 0,0.
export function IngredientIcon({ kind, size = 36 }) {
  let body;
  switch (kind) {
    case "almond":
      body = (<g><path d="M-13 0 C-7 -9 8 -8 14 0 C8 8 -7 9 -13 0Z" fill="#A3612F" stroke="#7C4520" strokeWidth="1.2" /><path d="M-8 -2 C-2 -4 5 -4 10 -1" stroke="#8A4D24" strokeWidth="1" fill="none" /></g>);
      break;
    case "cashew":
      body = (<path d="M-10 -6 A12 12 0 1 0 10 -6 L5 -3 A7 7 0 1 1 -5 -3Z" fill="#EED7A8" stroke="#C9A86E" strokeWidth="1.2" />);
      break;
    case "pistachio":
      body = (<g><ellipse rx="12" ry="8" fill="#D9C08F" stroke="#A88A55" strokeWidth="1.1" /><ellipse rx="8" ry="5" fill="#8DB255" /></g>);
      break;
    case "walnut":
      body = (<g><path d="M-12 -1 C-12 -10 -2 -11 0 -6 C2 -11 12 -10 12 -1 C12 9 2 11 0 6 C-2 11 -12 9 -12 -1Z" fill="#8C5A2E" stroke="#5E3A1B" strokeWidth="1.2" /><path d="M0 -6 L0 6" stroke="#5E3A1B" strokeWidth="1.2" /></g>);
      break;
    case "hazelnut":
      body = (<g><circle r="11" fill="#9B6335" stroke="#6A3E1C" strokeWidth="1.2" /><path d="M-10 -3 C-6 -12 6 -12 10 -3 C4 -6 -4 -6 -10 -3Z" fill="#C7A06A" /><circle cx="-3" cy="2" r="3" fill="#C08A58" opacity="0.6" /></g>);
      break;
    case "brazil":
      body = (<path d="M-13 3 C-10 -8 10 -9 13 0 C9 6 -6 9 -13 3Z" fill="#E6D3B0" stroke="#7A5634" strokeWidth="2" />);
      break;
    case "date":
      body = (<g><ellipse rx="13" ry="7" fill="#5A2A1C" stroke="#3A1810" strokeWidth="1.1" /><path d="M-8 -2 C-2 1 3 -3 9 0" stroke="#7E4430" strokeWidth="1.2" fill="none" /></g>);
      break;
    case "raisin":
      body = (<path d="M-9 -2 C-9 -9 2 -10 7 -6 C12 -2 9 8 1 9 C-6 10 -9 4 -9 -2Z" fill="#3A1F2B" stroke="#24121A" strokeWidth="1" />);
      break;
    case "makhana":
      body = (<g><circle r="11" fill="#FBF7EE" stroke="#D9CDB4" strokeWidth="1.2" /><circle cx="4" cy="-3" r="3" fill="#7A5A3A" opacity="0.7" /><circle cx="-4" cy="4" r="2" fill="#E9DFCB" /></g>);
      break;
    case "gond":
      body = (<g><path d="M-10 -4 L-3 -11 L8 -8 L11 2 L4 10 L-8 7Z" fill="#F2D98A" stroke="#C9A64A" strokeWidth="1.1" opacity="0.92" /><path d="M-4 -6 L3 -6 L1 0Z" fill="#FFF6D6" /></g>);
      break;
    case "ghee":
      body = (<g><path d="M0 -13 C6 -4 10 1 10 5 A10 10 0 0 1 -10 5 C-10 1 -6 -4 0 -13Z" fill="#F2B92E" stroke="#C98E14" strokeWidth="1.1" /><ellipse cx="-3" cy="3" rx="2.5" ry="4" fill="#FFE39A" /></g>);
      break;
    case "cocoa":
      body = (<g><path d="M-12 6 C-12 -4 -6 -9 0 -9 C6 -9 12 -4 12 6Z" fill="#3B2316" /><path d="M-13 6 L13 6" stroke="#2A170D" strokeWidth="2" strokeLinecap="round" /></g>);
      break;
    case "cardamom":
      body = (<g><path d="M-12 0 C-8 -7 8 -7 12 0 C8 7 -8 7 -12 0Z" fill="#9DB26A" stroke="#6E8441" strokeWidth="1.1" /><path d="M-8 0 L8 0" stroke="#6E8441" strokeWidth="0.9" /></g>);
      break;
    case "ginger":
      body = (<g><path d="M-12 6 C-12 -4 -6 -9 0 -9 C6 -9 12 -4 12 6Z" fill="#D9B27A" /><path d="M-13 6 L13 6" stroke="#B88B4E" strokeWidth="2" strokeLinecap="round" /></g>);
      break;
    case "oats":
      body = (<g><ellipse cx="-4" cy="-2" rx="8" ry="5" transform="rotate(-20 -4 -2)" fill="#EBCB90" stroke="#C49A5C" /><ellipse cx="5" cy="3" rx="8" ry="5" transform="rotate(25 5 3)" fill="#F1D7A4" stroke="#C49A5C" /></g>);
      break;
    case "honey":
      body = (<path d="M0 -12 C6 -3 9 2 9 5 A9 9 0 0 1 -9 5 C-9 2 -6 -3 0 -12Z" fill="#E3A73A" stroke="#B57E16" strokeWidth="1.1" />);
      break;
    case "pumpkin":
      body = <Seeds c="#5F8A3A" stroke="#3F5A20" r={3.8} />;
      break;
    case "sunflower":
      body = <Seeds c="#C9C2B0" stroke="#7D7766" r={3.4} />;
      break;
    case "melon":
      body = <Seeds c="#EFE6CF" stroke="#B5A887" r={3.4} />;
      break;
    case "flax":
      body = <Seeds c="#7A4A26" stroke="#4E2D15" r={2.8} />;
      break;
    case "sesame":
      body = <Seeds c="#F2E6C9" stroke="#BFAE86" r={2.6} />;
      break;
    case "blacksesame":
      body = <Seeds c="#2B2522" stroke="#000" r={2.6} />;
      break;
    case "poppy":
      body = <Seeds c="#F1EDE2" stroke="#BDB49E" r={2.2} shape="round" />;
      break;
    case "aliv":
      body = <Seeds c="#9B3D22" stroke="#5E2210" r={2.6} />;
      break;
    case "fenugreek":
      body = <Seeds c="#C9962E" stroke="#8C6413" r={2.6} />;
      break;
    default:
      body = <circle r="9" fill="#C9A36A" stroke="#9C7A45" strokeWidth="1.2" />;
  }
  return (
    <svg width={size} height={size} viewBox="-18 -18 36 36" aria-hidden="true">
      {body}
    </svg>
  );
}

// The finished ladoo: a round ball with specks of its ingredients.
function LadooBall({ kinds, dark, size = 168, seed = 1 }) {
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const specks = [];
  const palette = kinds.map((k) => SPECK[k]).filter(Boolean);
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 54;
    specks.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, c: palette[i % palette.length] || "#C9A36A", w: 2 + rnd() * 3.5, rot: rnd() * 180 });
  }
  const id = `lg-${seed}`;
  return (
    <svg width={size} height={size} viewBox="-66 -66 132 132" aria-hidden="true">
      <defs>
        <radialGradient id={id} cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor={dark ? "#7A4B33" : "#E2B26E"} />
          <stop offset="60%" stopColor={dark ? "#4A2C1D" : "#B9813F"} />
          <stop offset="100%" stopColor={dark ? "#2A170D" : "#8A5A2B"} />
        </radialGradient>
        <clipPath id={`${id}-c`}><circle r="58" /></clipPath>
      </defs>
      <ellipse cx="4" cy="60" rx="46" ry="7" fill="#2A201622" />
      <circle r="58" fill={`url(#${id})`} />
      <g clipPath={`url(#${id}-c)`}>
        {specks.map((p, i) => (
          <ellipse key={i} cx={p.x} cy={p.y} rx={p.w} ry={p.w * 0.6} transform={`rotate(${p.rot} ${p.x} ${p.y})`} fill={p.c} opacity="0.9" />
        ))}
      </g>
      <ellipse cx="-20" cy="-24" rx="16" ry="9" fill="#FFFFFF" opacity="0.18" transform="rotate(-30 -20 -24)" />
    </svg>
  );
}

function LadooCard({ product, index, active, playKey, onShop }) {
  const names = ingredientList(product.ingredients);
  const kinds = names.map(kindOf);
  const dark = kinds.includes("cocoa");
  const centrepiece = /hazelnut/i.test(product.name) ? "hazelnut" : null;
  const ring = names.length;
  const R = 112;
  const ballDelay = 1.2 + ring * 0.08 + 0.35;

  return (
    <div className="bg-white rounded-3xl shadow-sm border h-full flex flex-col" style={{ borderColor: "#2A201612" }}>
      <div
        key={playKey}
        className={`eo-maker relative mx-auto mt-4 ${active ? "eo-maker-play" : ""}`}
        style={{ width: 290, height: 290 }}
      >
        {names.map((n, i) => {
          const a = (i / ring) * Math.PI * 2 - Math.PI / 2;
          return (
            <div
              key={n}
              className="eo-ing absolute"
              title={n}
              style={{
                left: "50%",
                top: "50%",
                marginLeft: -18,
                marginTop: -18,
                "--x": `${Math.round(Math.cos(a) * R)}px`,
                "--y": `${Math.round(Math.sin(a) * R)}px`,
                "--in": `${i * 0.06}s`,
                "--fly": `${1.2 + i * 0.08}s`,
              }}
            >
              <IngredientIcon kind={kinds[i]} />
            </div>
          );
        })}
        <div className="eo-ball absolute left-1/2 top-1/2" style={{ marginLeft: -84, marginTop: -84, "--ball": `${ballDelay}s` }}>
          <LadooBall kinds={kinds} dark={dark} seed={index + 3} />
          {centrepiece && (
            <div
              className="eo-centre absolute left-1/2 top-1/2 rounded-full flex items-center justify-center"
              style={{ width: 64, height: 64, marginLeft: -32, marginTop: -38, background: "radial-gradient(circle, #F6E7CFd9 0 48%, #F6E7CF00 68%)", "--centre": `${ballDelay + 0.7}s` }}
            >
              <IngredientIcon kind={centrepiece} size={62} />
            </div>
          )}
        </div>
      </div>
      <div className="px-5 pb-5 pt-1 text-center flex-1 flex flex-col">
        <h3 className="eo-display text-xl font-semibold leading-tight" style={{ color: DARK }}>{product.name}</h3>
        {centrepiece && (
          <p className="text-xs mt-1" style={{ color: GREEN }}>With a whole hazelnut in the middle</p>
        )}
        <div className="mt-3 flex flex-wrap justify-center gap-1.5">
          {names.map((n, i) => (
            <span key={n} className="inline-flex items-center gap-1 rounded-full pl-0.5 pr-2.5 py-0.5 text-[11px] font-medium" style={{ background: "#F4EFE6", color: DARK }}>
              <span className="inline-flex h-5 w-5 items-center justify-center"><IngredientIcon kind={kinds[i]} size={20} /></span>
              {n}
            </span>
          ))}
        </div>
        <button
          type="button"
          onClick={onShop}
          className="mt-auto pt-4 text-sm font-semibold underline underline-offset-4"
          style={{ color: GREEN }}
        >
          See sizes &amp; price
        </button>
      </div>
    </div>
  );
}

export default function LadooMaker({ items, onShop }) {
  const track = useRef(null);
  const cardRefs = useRef([]);
  const [active, setActive] = useState(0);
  const [plays, setPlays] = useState(() => items.map(() => 0));
  const [seen, setSeen] = useState(false); // section scrolled into view at least once

  // Which card is nearest the middle of the strip.
  useEffect(() => {
    const root = track.current;
    if (!root) return;
    let frame = 0;
    const pick = () => {
      frame = 0;
      const mid = root.scrollLeft + root.clientWidth / 2;
      let best = 0, bestDist = Infinity;
      cardRefs.current.forEach((el, i) => {
        if (!el) return;
        const d = Math.abs(el.offsetLeft + el.clientWidth / 2 - mid);
        if (d < bestDist) { bestDist = d; best = i; }
      });
      setActive(best);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(pick); };
    root.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    pick();
    return () => { root.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); if (frame) cancelAnimationFrame(frame); };
  }, [items.length]);

  // Start the first animation only once the section is on screen.
  useEffect(() => {
    const el = track.current;
    if (!el || typeof IntersectionObserver === "undefined") { setSeen(true); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setSeen(true);
        io.disconnect();
      }
    }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Replay the animation each time a card comes to the middle.
  useEffect(() => {
    if (seen) setPlays((p) => p.map((v, j) => (j === active ? v + 1 : v)));
  }, [active, seen]);

  const goTo = (i) => {
    const el = cardRefs.current[Math.max(0, Math.min(items.length - 1, i))];
    if (el && track.current) {
      track.current.scrollTo({ left: el.offsetLeft - (track.current.clientWidth - el.clientWidth) / 2, behavior: "smooth" });
    }
  };
  const replay = () => setPlays((p) => p.map((v, j) => (j === active ? v + 1 : v)));

  return (
    <div className="relative">
      <style>{`
        /* Resting state (cards not in the middle): the finished ladoo. */
        .eo-maker .eo-ing { opacity: 0; transform: translate(var(--x), var(--y)) scale(0.4); }
        /* Playing: ingredients appear, fly in, then the ladoo forms. */
        .eo-maker-play .eo-ing { animation: eo-ing-in .45s ease-out var(--in) forwards, eo-ing-fly .7s cubic-bezier(.55,0,.75,.4) var(--fly) forwards; }
        .eo-maker-play .eo-ball { opacity: 0; transform: scale(0.2); animation: eo-ball-in .75s cubic-bezier(.2,1.4,.4,1) var(--ball) forwards; }
        .eo-maker-play .eo-centre { opacity: 0; animation: eo-centre-in .6s cubic-bezier(.2,1.3,.4,1) var(--centre) forwards; }
        @keyframes eo-ing-in { to { opacity: 1; transform: translate(var(--x), var(--y)) scale(1); } }
        @keyframes eo-ing-fly { from { opacity: 1; transform: translate(var(--x), var(--y)) scale(1) rotate(0deg); } 85% { opacity: 1; } to { opacity: 0; transform: translate(0, 0) scale(0.35) rotate(200deg); } }
        @keyframes eo-ball-in { 0% { opacity: 0; transform: scale(0.2) rotate(-90deg); } 60% { opacity: 1; transform: scale(1.08) rotate(8deg); } to { opacity: 1; transform: scale(1) rotate(0deg); } }
        @keyframes eo-centre-in { 0% { opacity: 0; transform: translateY(-60px) scale(1.3); } 70% { opacity: 1; transform: translateY(3px) scale(0.95); } to { opacity: 1; transform: translateY(0) scale(1); } }
        .eo-strip { scrollbar-width: none; }
        .eo-strip::-webkit-scrollbar { display: none; }
        @media (prefers-reduced-motion: reduce) {
          .eo-maker .eo-ing { animation: none !important; opacity: 0 !important; }
          .eo-maker .eo-ball, .eo-maker .eo-centre { animation: none !important; opacity: 1 !important; transform: none !important; }
        }
      `}</style>

      <div
        ref={track}
        className="eo-strip flex gap-4 overflow-x-auto snap-x snap-mandatory px-[8%] md:px-[calc(50%-190px)] pb-2"
        aria-roledescription="carousel"
        aria-label="How each ladoo is made"
      >
        {items.map((p, i) => (
          <div
            key={p.id}
            ref={(el) => (cardRefs.current[i] = el)}
            data-index={i}
            className="snap-center shrink-0 w-[84%] sm:w-[360px] md:w-[380px]"
            aria-label={`${i + 1} of ${items.length}: ${p.name}`}
          >
            <LadooCard product={p} index={i} active={seen && active === i} playKey={plays[i]} onShop={onShop} />
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-center gap-3">
        <button type="button" onClick={() => goTo(active - 1)} disabled={active === 0} aria-label="Previous ladoo" className="h-9 w-9 rounded-full border flex items-center justify-center disabled:opacity-30" style={{ borderColor: "#2A201622" }}>
          <ChevronLeft size={18} />
        </button>
        <div className="flex gap-1.5">
          {items.map((p, i) => (
            <button key={p.id} type="button" onClick={() => goTo(i)} aria-label={`Show ${p.name}`} className="h-2 rounded-full transition-all" style={{ width: i === active ? 22 : 8, background: i === active ? GREEN : "#2A201633" }} />
          ))}
        </div>
        <button type="button" onClick={() => goTo(active + 1)} disabled={active === items.length - 1} aria-label="Next ladoo" className="h-9 w-9 rounded-full border flex items-center justify-center disabled:opacity-30" style={{ borderColor: "#2A201622" }}>
          <ChevronRight size={18} />
        </button>
        <button type="button" onClick={replay} aria-label="Play again" className="ml-1 h-9 px-3 rounded-full border flex items-center gap-1 text-xs font-medium" style={{ borderColor: "#2A201622", color: MUTED }}>
          <RotateCcw size={14} /> Again
        </button>
      </div>
    </div>
  );
}
