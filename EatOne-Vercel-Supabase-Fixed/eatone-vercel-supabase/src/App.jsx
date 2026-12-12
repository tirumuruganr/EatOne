import React, { useState, useMemo, useRef, useEffect } from "react";
import QRCode from "qrcode";
import { createOrder, submitUtr } from "./orderApi.js";
import {
  products, CATEGORIES, getShippingWeight, isMetroPincode, calculateDeliveryCharge,
  parseTierGrams, inferRegionFromPincode,
} from "./shared/catalog.js";
import {
  WHATSAPP_NUMBER, WHATSAPP_DISPLAY, UPI_ID, UPI_PAYEE_NAME, FSSAI_NUMBER, BRAND_INSTAGRAM,
} from "./shared/business.js";
import {
  Leaf, Flame, Heart, Sparkles, Check, Plus, Minus, X, Copy,
  MessageCircle, ChevronDown, ChevronUp, ShoppingBag, Nut, Phone, MapPin, ShieldCheck, Play, ArrowRight, Star, Menu
} from "lucide-react";

/* ------------------------------------------------------------------
   EDIT THESE BEFORE GOING LIVE
------------------------------------------------------------------- */
const BRAND_LOGO = "/eatone-logo.png"; // served from public/, so it never breaks on redeploy
const LADOO_IMAGE = "https://eatone.vercel.app/assets/ladoo-real-BUc1IaPf.png";
const BOWL_IMAGE = "https://eatone.vercel.app/assets/ladoo-bowl-D35IW5oU.jpg";
// WhatsApp number, UPI ID, FSSAI number: edit them in src/shared/business.js

/* Instagram reels shown in "From our kitchen, to your feed".
   cover: put your own reel cover at public/reels/reel-N.jpg; until then the product photo (fallback) is shown. */
const REELS = [
  { url: "https://www.instagram.com/p/DeOJz-fTNOF/", views: "192K", title: "Wedding-season glow ladoos", cover: "/reels/reel-1.jpg", fallback: "/products/wedding-glow.jpg" },
  { url: "https://www.instagram.com/eat.one1/reel/DbfBniDSiKz/", views: "164K", title: "No sugar, all love: a box for your cutiepie", cover: "/reels/reel-2.jpg", fallback: "/products/hair-care-aliv-seed.jpg" },
  { url: "https://www.instagram.com/eat.one1/reel/DY8t5rsTG-V/", views: "160K", title: "A little comfort for her tough days", cover: "/reels/reel-3.jpg", fallback: "/products/chocolate-hazelnut-sugar-free.jpg" },
];

// Which kind of device is the customer on? (Android shows a UPI app chooser; iPhone needs one button per app)
function deviceKind() {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent || "";
  if (/Android/i.test(ua)) return "android";
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  return "desktop";
}

// iPhone: each UPI app has its own link prefix (upi://pay alone opens no app list on iOS)
const IOS_UPI_APPS = [
  { name: "Google Pay", prefix: "tez://upi/pay?" },
  { name: "PhonePe", prefix: "phonepe://pay?" },
  { name: "Paytm", prefix: "paytmmp://pay?" },
];

function upiParams(order) {
  return new URLSearchParams({
    pa: UPI_ID,
    pn: UPI_PAYEE_NAME,
    am: Number(order.total).toFixed(2),
    cu: "INR",
    tn: `EAT ONE ${order.orderId}`,
  }).toString();
}

// Opens a payment app link (a real link click works more reliably than changing the page address)
function openPaymentApp(url) {
  const a = document.createElement("a");
  a.href = url;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function upiLink(order) {
  return `upi://pay?${upiParams(order)}`;
}


function loadSavedOrder() {
  try { return JSON.parse(sessionStorage.getItem("eo-placed-order") || "null"); } catch { return null; }
}
function saveOrder(order) {
  try { order ? sessionStorage.setItem("eo-placed-order", JSON.stringify(order)) : sessionStorage.removeItem("eo-placed-order"); } catch { /* storage unavailable */ }
}


const DEFAULT_VISIBLE_TIERS = 3; // show 500g/750g/1kg by default, rest behind "show more sizes"

const ORBIT_INGREDIENTS = ["Almonds", "Flax Seeds", "Sunflower Seeds", "Rolled Oats", "Cashews", "Hazelnuts", "Pumpkin Seeds", "Walnuts"];

const benefits = [
  { icon: Flame, title: "Energy", text: "Slow-release fuel from nuts and jaggery — no sugar crash by 4pm." },
  { icon: Leaf, title: "Nutrition", text: "A working set of seeds, nuts and dates in every single ladoo." },
  { icon: Heart, title: "Made For You", text: "Everyday, celebratory or post-partum — a recipe for the moment." },
  { icon: Nut, title: "Premium Ingredients", text: "Almonds, cashews, hazelnuts and walnuts, always top grade." },
  { icon: Sparkles, title: "Hand-Rolled", text: "Small batches, rolled by hand, never machine-pressed." },
  { icon: Check, title: "Nothing Hidden", text: "No preservatives, no refined sugar, no artificial anything." },
];

const testimonials = [
  { quote: "\u201cFresh, delicious, and perfectly balanced in sweetness — every bite packed with crunchy nuts and nutritious seeds. Premium, gift-worthy packaging with an attractive design.\u201d" },
  { quote: "\u201cSuper delicious. And the plus point is it's healthy, so I can eat it without any guilt!\u201d" },
  { quote: "\u201cDelivery took a few days, but the whole box was finished in minutes. Very tasty — I'll reorder soon when I'm back in Bangalore.\u201d" },
  { quote: "\u201cReceived the order with proper packaging. The taste is really good, made with natural ingredients and no additives.\u201d" },
  { quote: "\u201cToo delicious and too yummy — packing is good, delivery is fast, and the price is reasonable. Definitely buying again!\u201d" },
];

const faqs = [
  { q: "What’s inside a Multi-Nutrition Ladoo?", a: "All the healthy nuts, seeds and dates which are essential for the body." },
  { q: "Does it contain added sugar?", a: "No." },
  { q: "Does it contain any preservatives or artificial ingredients?", a: "No." },
  { q: "Does it contain nuts or other allergens?", a: "Yes. Our products contain nuts (such as almonds, cashews, walnuts, pistachios, hazelnuts or Brazil nuts), and some also contain milk (ghee), sesame, poppy seeds, oats or honey. Each product's full ingredient and allergen list is under \"Ingredients & allergens\" on its card. Please ask us about possible cross-contamination before ordering." },
  { q: "How many ladoos should I eat in a day?", a: "1–3 ladoos a day." },
  { q: "Is it suitable for kids?", a: "Yes." },
  { q: "Is it suitable for pregnant or breastfeeding women?", a: "Yes." },
  { q: "How long do the ladoos stay fresh?", a: "60 days." },
  { q: "How should I store the ladoos?", a: "Store them in a cool, dry place in an airtight container." },
  { q: "Do they need to be refrigerated?", a: "Not necessary." },
  { q: "What sizes or quantities are available?", a: "Every product comes in 500 gm, 750 gm and 1 kg. Our Multi-Nutrition, Extra Dry Fruit, Gond-Poppy and Choco Hazelnut ladoos are also available in larger packs up to 5 kg." },
  { q: "Do you deliver everywhere in India?", a: "Yes." },
  { q: "How long does delivery take?", a: "Delivery typically takes 1–4 days." },
  { q: "How can I track my order?", a: "Once your box ships, we send the courier name and tracking number on WhatsApp. You can also open \"Track order\" on this website any time with your Order ID and phone number." },
  { q: "What should I do if my order arrives damaged?", a: "Please contact us through our Instagram handle @eat.one1." },
  { q: "Can I cancel or modify my order?", a: "No." },
  { q: "What payment methods do you accept?", a: "UPI (GPay, PhonePe, Paytm or any UPI app). After placing your order, pay the amount shown and send us the payment screenshot on WhatsApp. Cash on Delivery (COD) is not available." },
];

/* Warm cream + terracotta theme, matched to the reference site */
const CREAM = "#FFFFFF";
const BAND = "#EAF3E8";
const CARD = "#FFFFFF";
const CREAM_ALT = "#FFFFFF"; // kept for compatibility, same as CARD
const DARK = "#2A2016";
const MUTED = "#2A201677";
const SAGE_GREEN = "#3F6D3E";
const BADGE_GREEN_BG = "#DEEEDC";
const BURNT_ORANGE = "#CB6A35";
const STAR_GOLD = "#E3A73A";

const ACCENTS = {
  terracotta: { bg: BURNT_ORANGE, ring: BURNT_ORANGE },
  sage: { bg: SAGE_GREEN, ring: SAGE_GREEN },
  rust: { bg: "#B65C3F", ring: "#B65C3F" },
};

function Ladoo({ size = 44, seed = 0, src = LADOO_IMAGE, alt = "EAT ONE ladoo" }) {
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={(e) => { e.currentTarget.style.visibility = "hidden"; }}
      onLoad={(e) => { e.currentTarget.style.visibility = "visible"; }}
      width={size}
      height={size}
      className="shrink-0 rounded-full object-cover"
      style={{ width: size, height: size }}
    />
  );
}

/* One product card: photo, category, sizes, price, highlights, ingredients & allergens */
function ProductCard({ product, onAdd, hopKey }) {
  const [tierIdx, setTierIdx] = useState(0);
  const [allSizes, setAllSizes] = useState(false);
  const [details, setDetails] = useState(false);
  const tier = product.prices[tierIdx];
  const accent = ACCENTS[product.accent] || ACCENTS.terracotta;
  const tiers = allSizes ? product.prices : product.prices.slice(0, DEFAULT_VISIBLE_TIERS);
  return (
    <article className="flex flex-col rounded-3xl overflow-hidden border shadow-sm bg-white" style={{ borderColor: "#2A201614" }}>
      <div className="relative aspect-square overflow-hidden" style={{ background: BAND }}>
        <span key={hopKey} className={`block h-full w-full ${hopKey ? "eo-hop" : ""}`}>
          <img src={product.image || LADOO_IMAGE} alt={product.name} loading="lazy" className={product.image ? "h-full w-full object-cover" : "h-full w-full object-contain p-10"} />
        </span>
        <span className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold tracking-wider uppercase" style={{ color: SAGE_GREEN }}>
          {product.category}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="text-[11px] eo-mono" style={{ color: MUTED }}>
          {tier.quantity}{tier.minLadoos ? ` · ~${tier.minLadoos}–${tier.maxLadoos} pcs` : ""}
        </div>
        <h3 className="eo-display text-lg font-semibold leading-snug mt-1">{product.name}</h3>
        <p className="text-sm mt-1.5" style={{ color: MUTED }}>{product.blurb}</p>
        {product.highlights?.length > 0 && (
          <ul className="mt-3 space-y-1">
            {product.highlights.map((h) => (
              <li key={h} className="flex items-start gap-1.5 text-xs"><Check size={13} className="mt-0.5 shrink-0" color={SAGE_GREEN} /> {h}</li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={`${product.name} sizes`}>
          {tiers.map((t, i) => (
            <button
              key={t.quantity}
              type="button"
              onClick={() => setTierIdx(i)}
              aria-pressed={tierIdx === i}
              className="rounded-full px-3 py-1.5 text-xs font-semibold border eo-mono transition"
              style={tierIdx === i ? { background: accent.bg, color: "white", borderColor: accent.bg } : { borderColor: "#2A201633" }}
            >
              {t.quantity}
            </button>
          ))}
          {product.prices.length > DEFAULT_VISIBLE_TIERS && (
            <button type="button" onClick={() => { setAllSizes((v) => !v); if (allSizes && tierIdx >= DEFAULT_VISIBLE_TIERS) setTierIdx(0); }} className="text-xs font-semibold px-1" style={{ color: BURNT_ORANGE }}>
              {allSizes ? "Fewer sizes" : `More sizes (up to ${product.prices[product.prices.length - 1].quantity})`}
            </button>
          )}
        </div>

        <div className="mt-auto pt-4 flex items-center justify-between gap-3">
          <span className="eo-display text-2xl font-semibold">₹{tier.price}</span>
          <button
            type="button"
            onClick={() => onAdd(product, tier)}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-semibold text-white"
            style={{ background: accent.bg }}
          >
            <Plus size={15} /> Add to box
          </button>
        </div>

        <button type="button" onClick={() => setDetails((v) => !v)} aria-expanded={details} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold self-start" style={{ color: DARK }}>
          Ingredients &amp; allergens {details ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        {details && (
          <div className="mt-2 rounded-2xl p-3 text-xs space-y-2" style={{ background: CREAM }}>
            <p><span className="font-semibold">Ingredients: </span>{product.ingredients}</p>
            <p><span className="font-semibold">Allergens: </span>{product.allergens}</p>
            <p style={{ color: MUTED }}>Please ask us on WhatsApp about possible cross-contamination before ordering.</p>
          </div>
        )}
      </div>
    </article>
  );
}

function HeroArt() {
  const sizes = [30, 44, 60, 44, 30];
  return (
    <div className="flex items-end justify-center gap-3 md:gap-4">
      {sizes.map((s, i) => (
        <div key={i} style={{ transform: i === 2 ? "translateY(-8px)" : "none" }}>
          <div className="eo-float rounded-full shadow-lg" style={{ animationDelay: `${-i * 1.1}s` }}>
            <Ladoo size={s + 30} seed={i + 1} />
          </div>
        </div>
      ))}
    </div>
  );
}


const approximateLadooCount = (quantity) => {
  const counts = {
    "500 gm": "~33–35 pcs", "500gm": "~33–35 pcs",
    "750 gm": "~51–54 pcs", "750gm": "~51–54 pcs",
    "1 kg": "~66–70 pcs", "1.5 kg": "~99–105 pcs",
    "2 kg": "~132–140 pcs", "2.5 kg": "~165–175 pcs",
    "3 kg": "~198–210 pcs", "3.5 kg": "~231–245 pcs",
    "4 kg": "~264–280 pcs", "4.5 kg": "~297–315 pcs",
    "5 kg": "~330–350 pcs"
  };
  return counts[quantity] || "";
};

export default function EatOneSite() {

  const [category, setCategory] = useState("All");
  const [lastAdded, setLastAdded] = useState({ id: null, n: 0 }); // which card hops after "Add to box"
  const [cart, setCart] = useState([]);
  const [addPulse, setAddPulse] = useState(0);
  // Order saved in Supabase, waiting for UPI payment + UTR
  const [placedOrder, setPlacedOrder] = useState(loadSavedOrder);
  const [payOpen, setPayOpen] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [utr, setUtr] = useState("");
  const [utrSending, setUtrSending] = useState(false);
  const [utrError, setUtrError] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [showUtr, setShowUtr] = useState(false); // bumps on every "Add to your box" to replay the hop/pop
  const [openFaq, setOpenFaq] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimeoutRef = useRef(null);

  const showToast = (message) => {
    setToast(message);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => setToast(null), 2200);
  };

  const scrollToId = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    setMobileMenuOpen(false);
  };
  const [address, setAddress] = useState({ name: "", phone: "", line: "", pincode: "" });

  // Checkout validation
  const validName = /^[A-Za-z][A-Za-z .'-]*$/.test(address.name.trim());
  const validPhone = /^[6-9]\d{9}$/.test(address.phone.trim());
  const validPincode = /^[1-9]\d{5}$/.test(address.pincode.trim());

  const shownProducts = category === "All" ? products : products.filter((p) => p.category === category);

  const addToCart = (product, tier) => {
    setAddPulse((n) => n + 1);
    setLastAdded((l) => ({ id: product.id, n: l.n + 1 }));
    const key = `${product.id}-${tier.quantity}`;
    setCart((prev) => {
      const existing = prev.find((c) => c.key === key);
      if (existing) return prev.map((c) => (c.key === key ? { ...c, qty: c.qty + 1 } : c));
      return [...prev, { key, productId: product.id, productName: product.name, tierLabel: tier.quantity, price: tier.price, qty: 1 }];
    });
    showToast(`${product.name} (${tier.quantity}) added to your box`);
  };

  const updateQty = (key, delta) => {
    setCart((prev) => prev.map((c) => (c.key === key ? { ...c, qty: c.qty + delta } : c)).filter((c) => c.qty > 0));
  };
  const removeItem = (key) => setCart((prev) => prev.filter((c) => c.key !== key));

  const itemsTotal = cart.reduce((sum, c) => sum + c.price * c.qty, 0);
  const itemCount = cart.reduce((sum, c) => sum + c.qty, 0);
  const totalWeightGrams = cart.reduce((sum, c) => sum + parseTierGrams(c.tierLabel) * c.qty, 0);
  const inferredRegion = useMemo(() => validPincode ? inferRegionFromPincode(address.pincode) : null, [address.pincode, validPincode]);

  const shipping = useMemo(() => {
    if (!validPincode || totalWeightGrams <= 0) return null;
    try {
      const region = inferRegionFromPincode(address.pincode);
      if (!region) return null;
      return calculateDeliveryCharge({
        ladooWeightInGrams: totalWeightGrams,
        pincode: address.pincode,
        region,
      });
    } catch (error) {
      console.warn("Shipping calculation unavailable:", error.message);
      return { error: true };
    }
  }, [validPincode, totalWeightGrams, address.pincode]);

  const shippingCharge =
    shipping && !shipping.error && Number.isFinite(Number(shipping.deliveryCharge))
      ? Number(shipping.deliveryCharge)
      : 0;
  const total = itemsTotal + shippingCharge;
  const detailsComplete = validName && validPhone && address.line.trim().length >= 5 && validPincode;
  const addressComplete = detailsComplete && shipping && !shipping.error;
  // Heavy orders (over 2 kg, or over 1.5 kg to North India) have no shipping price in the
  // table. The customer sends the order on WhatsApp and EAT ONE replies with the shipping
  // charge and payment details. Nothing is saved in Supabase for these.
  const needsShippingQuote = cart.length > 0 && validPincode && Boolean(shipping?.error);
  const weightLabel = totalWeightGrams >= 1000 ? `${+(totalWeightGrams / 1000).toFixed(2)} kg` : `${totalWeightGrams} gm`;
  const quoteWhatsAppLink = () => {
    const lines = cart.map((c) => {
      const p = products.find((x) => x.id === c.productId);
      return `• ${p ? p.name : "Ladoo"} (${c.tierLabel}) × ${c.qty} — Rs.${c.price * c.qty}`;
    });
    const msg = [
      "Hi EAT ONE! I'd like to place a large order. Please tell me the shipping charge.",
      "",
      ...lines,
      `Items total: Rs.${itemsTotal}`,
      `Total weight: ${weightLabel}`,
      "",
      `Name: ${address.name.trim()}`,
      `Phone: ${address.phone}`,
      `Address: ${address.line.trim()}`,
      `Pincode: ${address.pincode}`,
    ].join("\n");
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
  };



  const placeOrder = async () => {
    if (placing) return;
    if (!addressComplete || cart.length === 0 || (shipping && shipping.error)) {
      if (!validName) showToast("Enter a valid name using letters only");
      else if (!validPhone) showToast("Enter a valid 10-digit Indian mobile number");
      else if (!validPincode) showToast("Enter a valid 6-digit delivery pincode");
      else if (shipping && shipping.error) showToast("Delivery is not available for this order/pincode");
      else showToast("Please complete your delivery details first");
      return;
    }

    try {
      setPlacing(true);
      // Saves the order in Supabase and gets the next EO-ORD number. Prices are worked out on the server.
      const { order } = await createOrder({ customer: { ...address }, cart });
      const placed = {
        orderId: order.orderId,
        total: Number(order.total),
        itemsTotal: Number(order.itemsTotal),
        shippingAmount: Number(order.shippingAmount),
        items: order.items,
        name: order.customer?.name,
        phone: order.customer?.phone,
        status: "pending",
      };
      setPlacedOrder(placed);
      saveOrder(placed);
      setCart([]);
      setCartOpen(false);
      setUtr("");
      setUtrError("");
      setPayOpen(true);
      // Android: open the UPI app chooser straight away (same tap as "Place order & pay").
      // If the phone blocks it, the big "Pay" button on the payment screen does the same.
      if (deviceKind() === "android") setTimeout(() => openPaymentApp(upiLink(placed)), 350);
    } catch (error) {
      console.error("Order creation failed:", error);
      showToast(`Could not place order: ${error.message || "Please try again."}`);
    } finally {
      setPlacing(false);
    }
  };

  // WhatsApp message for a saved order (customer taps it, so it is never blocked as a pop-up)
  const orderWhatsAppLink = (order, utrNumber) => {
    const lines = (order.items || []).map((i) => `• ${i.description} — ${i.quantity} — Rs.${i.amount}`);
    const msg = [
      "Hi EAT ONE! I've placed an order on the website.",
      "",
      `ORDER ID: ${order.orderId}`,
      ...lines,
      `Shipping: Rs.${order.shippingAmount}`,
      `Total: Rs.${order.total}`,
      utrNumber ? `UPI reference (UTR): ${utrNumber}` : "Payment: not yet paid",
      "",
      `Name: ${order.name}`,
    ].join("\n");
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
  };

  // After paying: customer sends the payment screenshot to us on WhatsApp
  const screenshotWhatsAppLink = (order) => {
    const msg = [
      "Hi EAT ONE! 🙌 I've paid for my ladoo box.",
      "",
      `Order ID: ${order.orderId}`,
      `Amount paid: Rs.${order.total}`,
      `Name: ${order.name}`,
      "",
      "Payment screenshot attached 👇",
    ].join("\n");
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`;
  };

  const markScreenshotSent = () => {
    const updated = { ...placedOrder, status: "screenshot_sent" };
    setPlacedOrder(updated);
    saveOrder(updated);
  };

  const sendUtr = async () => {
    const clean = utr.replace(/\D/g, "");
    if (clean.length !== 12) {
      setUtrError("The UTR / UPI reference number has 12 digits.");
      return;
    }
    try {
      setUtrSending(true);
      setUtrError("");
      await submitUtr({ orderId: placedOrder.orderId, phone: placedOrder.phone, utr: clean });
      const updated = { ...placedOrder, status: "utr_submitted", utr: clean };
      setPlacedOrder(updated);
      saveOrder(updated);
    } catch (error) {
      setUtrError(error.message || "Could not send the UTR. Please try again.");
    } finally {
      setUtrSending(false);
    }
  };

  // QR code for paying from a computer (scan with any UPI app)
  useEffect(() => {
    if (!payOpen || !placedOrder || placedOrder.status !== "pending") return;
    QRCode.toDataURL(upiLink(placedOrder), { width: 220, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(""));
  }, [payOpen, placedOrder]);

  const copyText = async (text, label) => {
    try { await navigator.clipboard.writeText(text); showToast(`${label} copied`); }
    catch { showToast(`${label}: ${text}`); }
  };



  return (
    <div className="min-h-screen pt-[96px] md:pt-[106px] overflow-x-hidden" style={{ background: CREAM, color: DARK, fontFamily: "'Inter', sans-serif", colorScheme: "light" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500;600&display=swap');
        .eo-display { font-family: 'Playfair Display', serif; }
        .eo-display-italic { font-family: 'Playfair Display', serif; font-style: italic; }
        .eo-mono { font-family: 'IBM Plex Mono', monospace; }
        .eo-scrollbar::-webkit-scrollbar { height: 6px; }
        .eo-scrollbar::-webkit-scrollbar-thumb { background: #D9775555; border-radius: 4px; }
        .eo-input { background: #F8F3E9; border: 1px solid #2A201622; border-radius: 10px; padding: 9px 12px; font-size: 13px; width: 100%; }
        .eo-input:focus { outline: none; border-color: #CB6A35; }
        @keyframes orbit-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes orbit-counter-spin { from { transform: rotate(0deg); } to { transform: rotate(-360deg); } }
        /* Ladoo motion: small, slow, transform-only, never blocks clicks */
        @keyframes eo-float { 0%, 100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(-6px) rotate(4deg); } }
        @keyframes eo-hop { 0% { transform: translateY(0) scale(1); } 40% { transform: translateY(-10px) scale(1.04) rotate(-6deg); } 70% { transform: translateY(0) scale(0.98); } 100% { transform: translateY(0) scale(1); } }
        @keyframes eo-pop { 0% { transform: scale(1); } 45% { transform: scale(1.3); } 100% { transform: scale(1); } }
        .eo-float { animation: eo-float 5.5s ease-in-out infinite; will-change: transform; }
        .eo-hop { animation: eo-hop 0.55s ease-out 1; }
        .eo-pop { animation: eo-pop 0.4s ease-out 1; }
        @keyframes eo-marquee { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        .eo-marquee { animation: eo-marquee 40s linear infinite; }
        @keyframes eo-crossfade { 0%, 38% { opacity: 0; } 50%, 88% { opacity: 1; } 100% { opacity: 0; } }
        .eo-crossfade { opacity: 0; animation: eo-crossfade 12s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .eo-float, .eo-hop, .eo-pop, .eo-crossfade, .eo-marquee, [style*="orbit-spin"], .nutrient-revolving > * { animation: none !important; }
        }
        html, body { overflow-x: hidden; max-width: 100%; }
      `}</style>

      {/* NAV */}
      <header className="fixed top-0 left-0 right-0 z-30 backdrop-blur border-b" style={{ background: "#F8F3E9EE", borderColor: "#2A201618" }}>
        <div className="text-center text-[11px] md:text-xs font-medium text-white px-4 py-1.5 truncate" style={{ background: SAGE_GREEN }}>
          Hand-rolled in Bangalore · Packed fresh · Shipped across India
        </div>
        <div className="max-w-6xl mx-auto grid grid-cols-[1fr_auto_1fr] gap-3 items-center px-5 py-3.5">
          <div className="flex items-center gap-3">
            <button className="md:hidden" onClick={() => setMobileMenuOpen((v) => !v)} aria-label="Menu">
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <nav className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium whitespace-nowrap">
              <button type="button" onClick={() => scrollToId("reels")} className="hover:opacity-70">Watch</button>
              <button type="button" onClick={() => scrollToId("nutrition")} className="hover:opacity-70">Nutrition</button>
            </nav>
          </div>
          <button type="button" onClick={() => window.location.reload()} className="flex justify-center">
            <span className="rounded-full px-2.5 py-1" style={{ background: "#FFFFFF" }}>
              <img src={BRAND_LOGO} alt="EAT ONE" className="h-8 md:h-9 object-contain block" />
            </span>
          </button>
          <div className="flex items-center justify-end gap-5">
            <nav className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium whitespace-nowrap">
              <button type="button" onClick={() => scrollToId("why")} className="hover:opacity-70 hidden lg:inline">Why</button>
              <button type="button" onClick={() => scrollToId("faq")} className="hover:opacity-70">FAQ</button>
              <button type="button" onClick={() => scrollToId("story")} className="hover:opacity-70">Our story</button>
              <a href="/track" className="hover:opacity-70">Track order</a>
            </nav>
            <button
              onClick={() => setCartOpen(true)}
              className="relative flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0"
              style={{ background: DARK }}
            >
              <ShoppingBag size={16} />
              <span className="hidden sm:inline">Your box</span>
              {itemCount > 0 && (
                <span key={addPulse} className={`absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-white ${addPulse ? "eo-pop" : ""}`} style={{ background: "#B65C3F" }}>
                  {itemCount}
                </span>
              )}
            </button>
          </div>
        </div>
        {mobileMenuOpen && (
          <nav className="md:hidden flex flex-col px-5 pb-4 gap-3 text-sm font-medium" style={{ borderTop: "1px solid #2A201618" }}>
            <button type="button" className="pt-3 text-left" onClick={() => scrollToId("reels")}>Watch</button>
            <button type="button" className="text-left" onClick={() => scrollToId("nutrition")}>Nutrition</button>
            <button type="button" className="text-left" onClick={() => scrollToId("why")}>Why</button>
            <button type="button" className="text-left" onClick={() => scrollToId("faq")}>FAQ</button>
            <a href="/track">Track order</a>
          </nav>
        )}
      </header>

      {/* HERO */}
      <section id="top" className="max-w-6xl mx-auto px-5 pt-14 pb-16 md:pt-20 md:pb-24 text-center">
        <div className="inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-wide uppercase mb-7" style={{ background: BADGE_GREEN_BG, color: SAGE_GREEN }}>
          <Sparkles size={13} /> Healthy delight, everyday
        </div>
        <h1 className="eo-display text-[2.6rem] leading-[1.08] md:text-6xl font-semibold max-w-4xl mx-auto">
          Nuts, seeds &amp; ghee, <em className="eo-display-italic" style={{ color: SAGE_GREEN, fontStyle: "italic" }}>rolled into joy.</em>
        </h1>
        <p className="mt-5 max-w-xl mx-auto text-base md:text-lg" style={{ color: MUTED }}>
          Small-batch ladoos, granola and more, made with ingredients you can read and a taste you'll keep coming back for.
        </p>
        <div className="mt-9"><HeroArt /></div>
        <button type="button" onClick={() => scrollToId("products")} className="mt-10 inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold text-white shadow-md" style={{ background: "#CB6A35" }}>
          Fill my ladoo box
        </button>
      </section>

      {/* STATS */}
      <section className="border-y" style={{ borderColor: "#2A201615", background: BAND }}>
        <div className="max-w-6xl mx-auto px-5 py-8">
          <div className="flex items-center justify-center gap-2 mb-6 text-sm">
            <span style={{ color: STAR_GOLD, letterSpacing: "1px" }}>★★★★★</span>
            <span style={{ color: MUTED }}>Rated 4.9 by our family</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
            {[
              ["5000+", "Ladoos served"],
              ["365 days", "Daily nutrition habit"],
              ["12+", "Premium ingredients"],
              ["Daily", "Handcrafted fresh"],
            ].map(([n, l]) => (
              <div key={l}>
                <div className="eo-display text-2xl md:text-3xl font-semibold" style={{ color: SAGE_GREEN }}>{n}</div>
                <div className="text-[11px] md:text-xs mt-1 tracking-wide uppercase" style={{ color: MUTED }}>{l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Gentle scrolling ribbon (stops when "reduce motion" is on) */}
      <div className="overflow-hidden py-3 border-y" style={{ background: DARK, borderColor: "#2A201622" }} aria-hidden="true">
        <div className="eo-marquee flex w-max gap-8 whitespace-nowrap text-xs md:text-sm font-semibold tracking-widest uppercase" style={{ color: "#F8F3E9" }}>
          {[0, 1].map((copy) => (
            <div key={copy} className="flex gap-8">
              {["Handmade in small batches", "Nuts & seeds in every bite", "One ladoo, one happy moment", "From our kitchen to your door"].map((t) => (
                <span key={t} className="flex items-center gap-8">{t} <span style={{ color: STAR_GOLD }}>✳</span></span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <section id="products" className="max-w-6xl mx-auto px-5 py-16 md:py-20 scroll-mt-24">
        <div className="text-center mb-8">
          <div className="text-xs font-semibold tracking-widest uppercase" style={{ color: SAGE_GREEN }}>Mix & match</div>
          <h2 className="eo-display text-3xl md:text-4xl font-semibold mt-2">Pick a ladoo. Pick a size. Done.</h2>
          <p className="text-sm mt-2" style={{ color: MUTED }}>Every pack lists its ingredients and allergens. Tap "Ingredients &amp; allergens" on any product.</p>
        </div>

        <div className="flex flex-wrap justify-center gap-2 mb-8" role="group" aria-label="Filter by category">
          {["All", ...CATEGORIES].map((c) => {
            const count = c === "All" ? products.length : products.filter((p) => p.category === c).length;
            const on = category === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                aria-pressed={on}
                className="rounded-full px-4 py-2 text-sm font-semibold border transition"
                style={on ? { background: DARK, color: "white", borderColor: DARK } : { borderColor: "#2A201633", color: DARK }}
              >
                {c === "All" ? "All snacks" : c} <span className="opacity-60">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {shownProducts.map((p) => (
            <ProductCard key={p.id} product={p} onAdd={addToCart} hopKey={lastAdded.id === p.id ? lastAdded.n : 0} />
          ))}
        </div>
      </section>

      {/* REELS */}
      <section id="reels" className="max-w-6xl mx-auto px-5 py-16 md:py-20 scroll-mt-24">
        <div className="flex items-end justify-between mb-8">
          <div>
            <div className="text-xs font-semibold tracking-widest uppercase" style={{ color: SAGE_GREEN }}>Watch</div>
            <h2 className="eo-display text-3xl md:text-4xl font-semibold mt-2">Watch the ladoos get rolled.</h2>
          </div>
          <a href={BRAND_INSTAGRAM} target="_blank" rel="noreferrer" className="hidden sm:block text-sm font-medium shrink-0" style={{ color: MUTED }}>
            @eat.one1 →
          </a>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {REELS.map((reel) => (
            <a
              key={reel.url}
              href={reel.url}
              target="_blank"
              rel="noreferrer"
              aria-label={`Watch "${reel.title}" on Instagram`}
              className="relative aspect-[9/13] rounded-2xl overflow-hidden flex items-center justify-center group"
              style={{ background: `linear-gradient(160deg, ${SAGE_GREEN}dd, ${DARK})` }}
            >
              <img
                src={reel.cover}
                alt=""
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                onError={(e) => {
                  if (e.currentTarget.dataset.fallback !== "1") { e.currentTarget.dataset.fallback = "1"; e.currentTarget.src = reel.fallback; }
                  else e.currentTarget.style.display = "none";
                }}
              />
              <span className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/20" />
              <span className="absolute top-3 left-3 text-[10px] font-semibold text-white bg-black/40 rounded-full px-2 py-0.5">REEL{reel.views ? ` · ${reel.views} views` : ""}</span>
              <div className="relative h-12 w-12 rounded-full bg-white/90 flex items-center justify-center group-hover:scale-110 transition">
                <Play size={18} fill={DARK} color={DARK} />
              </div>
              <span className="absolute bottom-3 left-3 right-3 text-xs font-semibold text-white leading-snug">{reel.title}</span>
            </a>
          ))}
          <a
            href={BRAND_INSTAGRAM}
            target="_blank"
            rel="noreferrer"
            className="relative aspect-[9/13] rounded-2xl overflow-hidden flex flex-col items-center justify-center text-center p-4 text-white"
            style={{ background: `linear-gradient(160deg, ${BURNT_ORANGE}, ${DARK})` }}
          >
            <span className="eo-display text-xl font-semibold">More ladoo love</span>
            <span className="text-xs mt-2 text-white/85">Follow @eat.one1 for recipes, unboxings and new flavours</span>
            <span className="mt-4 rounded-full bg-white px-4 py-1.5 text-xs font-semibold" style={{ color: DARK }}>Follow on Instagram</span>
          </a>
        </div>
      </section>

      {/* INGREDIENTS */}
      <section id="nutrition" className="max-w-4xl mx-auto px-5 py-16 md:py-20 text-center scroll-mt-24">
        <div className="text-xs font-semibold tracking-widest uppercase" style={{ color: SAGE_GREEN }}>Daily Nutrition</div>
        <h2 className="eo-display text-3xl md:text-5xl font-semibold mt-2 leading-tight">
          A bowl of <em className="eo-display-italic" style={{ color: SAGE_GREEN, fontStyle: "italic" }}>simple, honest</em> ingredients.
        </h2>
        <p className="mt-4 max-w-md mx-auto text-sm md:text-base" style={{ color: MUTED }}>
          Nothing artificial. Nothing hidden. Just the things grandma would approve of.
        </p>
        <div className="relative mt-14 mx-auto flex items-center justify-center" style={{ width: "min(80vw, 420px)", height: "min(80vw, 420px)" }}>
          <div className="relative h-72 w-72 md:h-96 md:w-96 rounded-full overflow-hidden shadow-lg">
            <img src={BOWL_IMAGE} alt="Bowl of EAT ONE ladoos" className="h-full w-full object-cover" />
            {/* Granola bowl slowly fades in and out over the ladoo bowl (stays hidden if "reduce motion" is on) */}
            <img src="/products/granola.jpg" alt="Bowl of EAT ONE granola" loading="lazy" className="eo-crossfade absolute inset-0 h-full w-full object-cover" />
          </div>
          {ORBIT_INGREDIENTS.map((name, i) => {
            const duration = 28;
            const delay = -(duration / ORBIT_INGREDIENTS.length) * i;
            return (
              <div
                key={name}
                className="absolute top-1/2 left-1/2"
                style={{
                  width: 0,
                  height: 0,
                  transform: `rotate(${(360 / ORBIT_INGREDIENTS.length) * i}deg)`,
                  animation: `orbit-spin ${duration}s linear infinite`,
                  animationDelay: `${delay}s`,
                }}
              >
                <div style={{ transform: "translate(clamp(115px, 33vw, 190px), 0)" }}>
                  <div
                    className="rounded-full px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap shadow-sm"
                    style={{
                      background: CARD,
                      border: `1px solid ${SAGE_GREEN}33`,
                      color: SAGE_GREEN,
                      animation: `orbit-counter-spin ${duration}s linear infinite`,
                      animationDelay: `${delay}s`,
                    }}
                  >
                    {name}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

      </section>

      {/* WHY */}
      {/* STORY */}
      <section id="story" className="px-5 py-16 md:py-20 scroll-mt-24" style={{ background: BAND }}>
        <div className="max-w-5xl mx-auto grid md:grid-cols-2 gap-10 items-center">
          <div>
            <div className="text-xs font-semibold tracking-widest uppercase" style={{ color: SAGE_GREEN }}>Hi, we're EAT ONE</div>
            <h2 className="eo-display text-3xl md:text-4xl font-semibold mt-2 leading-tight">
              A little care. <em className="eo-display-italic" style={{ color: SAGE_GREEN, fontStyle: "italic" }}>In every bite.</em>
            </h2>
            <p className="mt-4 text-sm md:text-base" style={{ color: MUTED }}>
              EAT ONE started with a simple idea: make everyday snacking a little more thoughtful, and a whole lot more enjoyable.
            </p>
            <p className="mt-3 text-sm md:text-base" style={{ color: MUTED }}>
              Based in Bangalore, we share our batches, packing days and snack moments with a growing community on Instagram.
              From granola mornings to little laddoo breaks, we love making room for the small things.
            </p>
            <a href={BRAND_INSTAGRAM} target="_blank" rel="noreferrer" className="inline-block mt-5 text-sm font-semibold" style={{ color: BURNT_ORANGE }}>
              Come say hello on Instagram →
            </a>
          </div>
          <div className="grid gap-3">
            {[
              { icon: Leaf, title: "Know your ingredients", text: "Every product lists its ingredients and allergens, right on this page." },
              { icon: Heart, title: "Made for your everyday", text: "From slow breakfasts to those on-the-go moments." },
              { icon: ShoppingBag, title: "A thoughtful little delivery", text: "A bit of Bangalore, on its way to your doorstep, with tracking on WhatsApp." },
            ].map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-3 rounded-2xl bg-white p-4 shadow-sm">
                <span className="h-10 w-10 shrink-0 rounded-full flex items-center justify-center" style={{ background: BADGE_GREEN_BG }}><Icon size={18} color={SAGE_GREEN} /></span>
                <div>
                  <div className="text-sm font-semibold">{title}</div>
                  <div className="text-xs mt-0.5" style={{ color: MUTED }}>{text}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="why" className="max-w-6xl mx-auto px-5 py-16 md:py-20 scroll-mt-24">
        <div className="text-center mb-10">
          <div className="text-xs font-semibold tracking-widest uppercase" style={{ color: SAGE_GREEN }}>Why EAT ONE</div>
          <h2 className="eo-display text-3xl md:text-4xl font-semibold mt-2">Small bite. <em className="eo-display-italic" style={{ fontStyle: "italic" }}>Big smile.</em></h2>
          <p className="mt-3 max-w-md mx-auto text-sm md:text-base" style={{ color: MUTED }}>
            Real ingredients you can read on the pack, rolled by hand in small batches. A snack you'll actually look forward to.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-5">
          {benefits.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl p-6" style={{ background: CARD, border: "1px solid #2A201610" }}>
              <div className="h-10 w-10 rounded-full flex items-center justify-center mb-4" style={{ background: BADGE_GREEN_BG }}>
                <Icon size={18} color={SAGE_GREEN} />
              </div>
              <h3 className="eo-display font-semibold text-lg">{title}</h3>
              <p className="text-sm mt-1.5" style={{ color: MUTED }}>{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* TESTIMONIALS */}
      <section id="reviews" className="border-y scroll-mt-24" style={{ borderColor: "#2A201615", background: BAND }}>
        <div className="max-w-6xl mx-auto px-5 py-16 md:py-20">
          <div className="text-center mb-10">
            <div className="text-xs font-semibold tracking-widest uppercase" style={{ color: SAGE_GREEN }}>Loved daily</div>
            <h2 className="eo-display text-3xl md:text-4xl font-semibold mt-2">Kind words from happy snackers.</h2>
          </div>
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-5">
            {testimonials.map((t, i) => (
              <div key={i} className="rounded-2xl p-6" style={{ background: CARD }}>
                <div className="text-sm mb-3" style={{ color: STAR_GOLD, letterSpacing: "1px" }}>★★★★★</div>
                <p className="text-sm leading-relaxed italic" style={{ fontStyle: "italic" }}>{t.quote}</p>
                <div className="flex items-center gap-1.5 mt-5 text-xs font-medium" style={{ color: SAGE_GREEN }}>
                  <ShieldCheck size={13} /> Verified Customer
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-3xl mx-auto px-5 py-16 md:py-20 scroll-mt-24">
        <div className="text-center mb-10">
          <div className="text-xs font-semibold tracking-widest uppercase" style={{ color: SAGE_GREEN }}>Questions</div>
          <h2 className="eo-display text-3xl md:text-4xl font-semibold mt-2">Got questions? We've got answers.</h2>
        </div>
        <div className="space-y-3">
          {faqs.map((f, i) => (
            <div key={i} className="rounded-2xl overflow-hidden" style={{ background: CARD, border: "1px solid #2A201612" }}>
              <button onClick={() => setOpenFaq(openFaq === i ? null : i)} className="w-full flex items-center justify-between px-5 py-4 text-left font-semibold text-sm">
                {f.q}
                {openFaq === i ? <span className="text-lg leading-none shrink-0 ml-3">−</span> : <span className="text-lg leading-none shrink-0 ml-3">+</span>}
              </button>
              {openFaq === i && <div className="px-5 pb-4 text-sm" style={{ color: MUTED }}>{f.a}</div>}
            </div>
          ))}
        </div>
      </section>

      {/* FOOTER CTA */}
      <section className="text-center px-5 py-16 md:py-20" style={{ background: CREAM, color: DARK }}>
        <h2 className="eo-display text-3xl md:text-4xl font-semibold">
          Ready for your <em className="eo-display-italic" style={{ color: SAGE_GREEN, fontStyle: "italic" }}>ladoo moment?</em>
        </h2>
        <p className="mt-3" style={{ color: MUTED }}>Pick your box today. We'll roll it, pack it and send it your way.</p>
        <button
          type="button"
          onClick={() => (cart.length ? setCartOpen(true) : scrollToId("products"))}
          className="mt-7 inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold text-white disabled:opacity-40"
          style={{ background: DARK }}
        >
          {cart.length ? "Review your box & pay" : "Build your box"} <ArrowRight size={15} />
        </button>
      </section>

      {/* FOOTER LINKS */}
      <footer style={{ background: BAND }}>
        <div className="max-w-6xl mx-auto px-5 py-12 grid md:grid-cols-3 gap-8 text-sm text-left">
          <div>
            <div className="eo-display text-lg font-semibold">EAT ONE</div>
            <p className="mt-2 max-w-xs" style={{ color: MUTED }}>Healthy delight, everyday. Handcrafted multinutrient ladoos for your daily dose of goodness.</p>
          </div>
          <div>
            <div className="text-xs font-semibold tracking-widest uppercase mb-2" style={{ color: SAGE_GREEN }}>Shop</div>
            <div className="space-y-1.5" style={{ color: BURNT_ORANGE }}>
              <button type="button" className="block hover:opacity-70 text-left" onClick={() => scrollToId("products")}>Order Now</button>
              <button type="button" className="block hover:opacity-70 text-left" onClick={() => scrollToId("why")}>Why EAT ONE</button>
              <button type="button" className="block hover:opacity-70 text-left" onClick={() => scrollToId("faq")}>FAQs</button>
              <a href="/track" className="block hover:opacity-70">Track your order</a>
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold tracking-widest uppercase mb-2" style={{ color: SAGE_GREEN }}>Contact</div>
            <div className="space-y-1.5" style={{ color: BURNT_ORANGE }}>
              <div>WhatsApp: {WHATSAPP_DISPLAY}</div>
              <a href={BRAND_INSTAGRAM} className="block hover:opacity-70">Instagram @eat.one1</a>
            </div>
            <div className="flex items-center gap-1.5 mt-3 text-xs" style={{ color: MUTED }}>
              <ShieldCheck size={13} /> FSSAI Registered: {FSSAI_NUMBER}
            </div>
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-5 pb-6 flex flex-col md:flex-row justify-between gap-2 text-xs" style={{ color: "#2A201666" }}>
          <div>© 2026 EAT ONE. Handmade with care.</div>
          <div>Healthy Delight Everyday.</div>
        </div>
      </footer>

      {/* Toast notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full px-4 py-2.5 shadow-lg text-sm font-medium text-white" style={{ background: DARK }}>
          <Check size={15} color={BADGE_GREEN_BG} /> {toast}
        </div>
      )}

      {/* Floating Order Now button */}
      <a
        href={cart.length ? "#" : `https://wa.me/${WHATSAPP_NUMBER}`}
        onClick={(e) => { if (cart.length) { e.preventDefault(); setCartOpen(true); } }}
        target="_blank"
        rel="noreferrer"
        className="fixed bottom-5 right-5 z-20 flex items-center gap-2 rounded-full pl-1.5 pr-4 py-1.5 shadow-lg"
        style={{ background: CARD, border: "1px solid #2A201615" }}
      >
        <span className="h-9 w-9 rounded-full overflow-hidden flex items-center justify-center"><Ladoo size={36} seed={7} /></span>
        <span className="text-sm font-semibold" style={{ color: DARK }}>Order Now</span>
      </a>

      {/* Reminder to finish paying a saved order */}
      {placedOrder && placedOrder.status === "pending" && !payOpen && (
        <button
          type="button"
          onClick={() => setPayOpen(true)}
          className="fixed bottom-20 right-5 z-20 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-lg"
          style={{ background: BURNT_ORANGE }}
        >
          Pay for {placedOrder.orderId}
        </button>
      )}

      {/* PAYMENT: order saved -> pay by UPI -> enter UTR */}
      {payOpen && placedOrder && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center" role="dialog" aria-modal="true" aria-label="Pay for your order">
          <div className="absolute inset-0 bg-black/40" onClick={() => setPayOpen(false)} />
          <div className="relative w-full md:max-w-md max-h-[92vh] overflow-y-auto rounded-t-3xl md:rounded-3xl p-6" style={{ background: CARD, color: DARK }}>
            <button type="button" onClick={() => setPayOpen(false)} className="absolute top-4 right-4" aria-label="Close"><X size={20} /></button>

            <div className="text-xs font-semibold tracking-widest uppercase" style={{ color: SAGE_GREEN }}>Order placed · your ladoos are getting ready to roll</div>
            <div className="mt-1 flex items-center gap-2">
              <span className="eo-mono text-xl font-bold">{placedOrder.orderId}</span>
              <button type="button" onClick={() => copyText(placedOrder.orderId, "Order ID")} aria-label="Copy Order ID"><Copy size={15} /></button>
            </div>
            <p className="text-xs mt-1" style={{ color: MUTED }}>Keep this Order ID. It will be on your invoice.</p>

            <div className="mt-4 rounded-2xl p-4 text-sm" style={{ background: BAND }}>
              {(placedOrder.items || []).map((i) => (
                <div key={i.description + i.quantity} className="flex justify-between gap-3">
                  <span>{i.description} <span style={{ color: MUTED }}>· {i.quantity}</span></span>
                  <span className="eo-mono">₹{i.amount}</span>
                </div>
              ))}
              <div className="flex justify-between gap-3 mt-1" style={{ color: MUTED }}>
                <span>Shipping</span><span className="eo-mono">₹{placedOrder.shippingAmount}</span>
              </div>
              <div className="flex justify-between gap-3 mt-2 pt-2 border-t font-semibold" style={{ borderColor: "#2A201622" }}>
                <span>Amount to pay</span><span className="eo-mono text-base">₹{placedOrder.total}</span>
              </div>
            </div>

            {placedOrder.status === "pending" ? (
              <>
                <h3 className="mt-5 font-semibold">1. Pay ₹{placedOrder.total} by UPI</h3>
                {deviceKind() === "ios" ? (
                  <>
                    <p className="text-xs mt-1" style={{ color: MUTED }}>Tap your UPI app. The amount and our UPI ID are filled in for you.</p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {IOS_UPI_APPS.map((app) => (
                        <a
                          key={app.name}
                          href={`${app.prefix}${upiParams(placedOrder)}`}
                          className="flex items-center justify-center rounded-2xl px-2 py-3 text-xs font-semibold text-white text-center"
                          style={{ background: SAGE_GREEN }}
                        >
                          {app.name}
                        </a>
                      ))}
                    </div>
                  </>
                ) : (
                  <a
                    href={upiLink(placedOrder)}
                    className="mt-2 w-full md:hidden flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
                    style={{ background: SAGE_GREEN }}
                  >
                    Pay ₹{placedOrder.total} with GPay / PhonePe / Paytm
                  </a>
                )}
                <div className="hidden md:flex flex-col items-center mt-2">
                  {qrDataUrl && <img src={qrDataUrl} alt={`UPI QR code to pay ₹${placedOrder.total}`} width={180} height={180} />}
                  <span className="text-xs mt-1" style={{ color: MUTED }}>Scan with any UPI app</span>
                </div>
                <p className="text-xs mt-3 text-center md:hidden" style={{ color: MUTED }}>
                  App didn't open? (Common inside Instagram.) Copy our UPI ID below and pay ₹{placedOrder.total} from your UPI app, or open this page in Chrome / Safari.
                </p>
                <div className="mt-2 flex items-center justify-center gap-2 text-xs" style={{ color: MUTED }}>
                  UPI ID: <span className="eo-mono" style={{ color: DARK }}>{UPI_ID}</span>
                  <button type="button" onClick={() => copyText(UPI_ID, "UPI ID")} aria-label="Copy UPI ID"><Copy size={13} /></button>
                </div>

                <h3 className="mt-5 font-semibold">2. Send us the payment screenshot</h3>
                <p className="text-xs mt-1" style={{ color: MUTED }}>
                  Take a screenshot of the "Payment successful" screen and send it on WhatsApp. Your Order ID is already in the message.
                </p>
                <a
                  href={screenshotWhatsAppLink(placedOrder)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={markScreenshotSent}
                  className="mt-3 w-full flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
                  style={{ background: "#1FA855" }}
                >
                  <MessageCircle size={16} /> Send screenshot on WhatsApp
                </a>

                <button type="button" onClick={() => setShowUtr((v) => !v)} className="mt-3 w-full text-xs underline" style={{ color: MUTED }}>
                  {showUtr ? "Hide" : "Prefer to type the 12-digit UTR instead?"}
                </button>
                {showUtr && (
                  <div className="mt-2">
                    <input
                      className="eo-input eo-mono"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="12-digit UTR / UPI Ref No"
                      value={utr}
                      onChange={(e) => { setUtr(e.target.value.replace(/\D/g, "").slice(0, 12)); setUtrError(""); }}
                      aria-label="UTR or UPI reference number"
                    />
                    {utrError && <p className="text-xs mt-1.5" style={{ color: "#B3261E" }}>{utrError}</p>}
                    <button
                      type="button"
                      onClick={sendUtr}
                      disabled={utrSending || utr.length !== 12}
                      className="mt-2 w-full rounded-full px-6 py-2.5 text-sm font-semibold text-white disabled:opacity-40"
                      style={{ background: DARK }}
                    >
                      {utrSending ? "Sending…" : "Confirm with UTR"}
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="mt-5 text-center">
                <div className="mx-auto h-12 w-12 rounded-full flex items-center justify-center" style={{ background: BADGE_GREEN_BG }}>
                  <Check size={24} color={SAGE_GREEN} />
                </div>
                <h3 className="mt-3 font-semibold">Yay! Your ladoo box is in the queue 🎉</h3>
                <p className="text-sm mt-1" style={{ color: MUTED }}>
                  {placedOrder.utr ? <>UTR <span className="eo-mono">{placedOrder.utr}</span> received. </> : "Thanks for the screenshot! "}
                  We'll confirm your payment and send your invoice on WhatsApp to {placedOrder.phone}. Then we hand-roll, pack and ship.
                </p>
                {placedOrder.status === "screenshot_sent" && (
                  <a href={screenshotWhatsAppLink(placedOrder)} target="_blank" rel="noreferrer" className="inline-block mt-2 text-xs underline" style={{ color: MUTED }}>
                    WhatsApp didn't open? Send the screenshot again
                  </a>
                )}
              </div>
            )}

            <a
              href={orderWhatsAppLink(placedOrder, placedOrder.utr)}
              target="_blank"
              rel="noreferrer"
              className="mt-4 w-full flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold border"
              style={{ borderColor: "#2A201633", color: DARK }}
            >
              <MessageCircle size={15} /> Questions? Chat with us on WhatsApp
            </a>
            {placedOrder.status !== "pending" && (
              <button type="button" onClick={() => { setPayOpen(false); setPlacedOrder(null); saveOrder(null); }} className="mt-2 w-full text-xs underline" style={{ color: MUTED }}>
                Done
              </button>
            )}
          </div>
        </div>
      )}

      {/* CART DRAWER */}
      {cartOpen && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div className="absolute inset-0 bg-black/30" onClick={() => setCartOpen(false)} />
          <div className="relative w-full max-w-sm h-full flex flex-col" style={{ background: CREAM }}>
            <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: "#2A201622" }}>
              <h3 className="eo-display font-semibold text-lg">Your box</h3>
              <button onClick={() => setCartOpen(false)}><X size={20} /></button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {cart.length === 0 ? (
                <p className="text-sm mt-8 text-center" style={{ color: "#2A201677" }}>Nothing here yet — add a pack to begin.</p>
              ) : (
                <>
                  {/* WhatsApp number — shown once items are added */}
                  <a
                    href={`https://wa.me/${WHATSAPP_NUMBER}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-3 rounded-xl px-4 py-3"
                    style={{ background: "#3F6D3E22" }}
                  >
                    <Phone size={16} style={{ color: "#4B6043" }} />
                    <div>
                      <div className="text-xs" style={{ color: "#2A201688" }}>We'll confirm your order on</div>
                      <div className="eo-mono text-sm font-semibold">{WHATSAPP_DISPLAY}</div>
                    </div>
                  </a>

                  <div className="space-y-3">
                    {cart.map((c) => (
                      <div key={c.key} className="flex items-center gap-3 rounded-xl p-3" style={{ background: CREAM_ALT }}>
                        <Ladoo size={34} seed={c.productId} src={products.find((p) => p.id === c.productId)?.image || LADOO_IMAGE} alt={c.productName} />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold truncate">{c.productName}</div>
                          <div className="eo-mono text-xs" style={{ color: "#2A201688" }}>{c.tierLabel} · ₹{c.price}</div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => updateQty(c.key, -1)} className="h-6 w-6 rounded-full flex items-center justify-center" style={{ background: "#2A201611" }}><Minus size={12} /></button>
                          <span className="eo-mono text-sm w-4 text-center">{c.qty}</span>
                          <button onClick={() => updateQty(c.key, 1)} className="h-6 w-6 rounded-full flex items-center justify-center" style={{ background: "#2A201611" }}><Plus size={12} /></button>
                        </div>
                        <button onClick={() => removeItem(c.key)} className="ml-1" style={{ color: "#B65C3F" }}><X size={15} /></button>
                      </div>
                    ))}
                  </div>

                  {/* Address page */}
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-semibold mb-2">
                      <MapPin size={14} /> Delivery address <span style={{ color: "#B65C3F" }}>*</span>
                    </div>
                    <div className="space-y-2">
                      <input required className="eo-input" placeholder="Full name *" value={address.name} onChange={(e) => setAddress((a) => ({ ...a, name: e.target.value.replace(/[^A-Za-z .\'-]/g, "") }))} />
                      <input required className="eo-input" placeholder="Phone number *" value={address.phone} onChange={(e) => setAddress((a) => ({ ...a, phone: e.target.value.replace(/\D/g, "").slice(0, 10) }))} />
                      <textarea required className="eo-input" rows={2} placeholder="Address (house no, street, area, city) *" value={address.line} onChange={(e) => setAddress((a) => ({ ...a, line: e.target.value }))} />
                      <input required className="eo-input" placeholder="Pincode *" value={address.pincode} onChange={(e) => setAddress((a) => ({ ...a, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) }))} />
                    </div>
                    <p className="text-[11px] mt-2" style={{ color: "#2A201666" }}>* All fields are required to place an order.
              {address.name && !validName && <div className="text-xs mt-1" style={{color:"#B65C3F"}}>Name must contain letters only.</div>}
              {address.phone && !validPhone && <div className="text-xs mt-1" style={{color:"#B65C3F"}}>Enter a valid 10-digit Indian mobile number.</div>}
              {address.pincode && !validPincode && <div className="text-xs mt-1" style={{color:"#B65C3F"}}>Enter a valid 6-digit pincode.</div>}</p>
                  </div>
                </>
              )}
            </div>

            <div className="px-5 py-5 border-t" style={{ borderColor: "#2A201622" }}>
              <div className="flex justify-between text-sm mb-1.5">
                <span style={{ color: "#2A201688" }}>Items</span>
                <span className="eo-mono">₹{itemsTotal}</span>
              </div>
              <div className="flex justify-between text-sm mb-4">
                <span style={{ color: "#2A201688" }}>Shipping</span>
                <span className="eo-mono">
                  {!cart.length
                    ? "—"
                    : address.pincode.trim().length < 6
                    ? "Enter pincode"
                    : shipping?.error
                    ? "We'll tell you on WhatsApp"
                    : `₹${shipping.deliveryCharge}`}
                </span>
              </div>
              <div className="flex justify-between text-sm font-semibold mb-4 pt-2 border-t" style={{ borderColor: "#2A201615" }}>
                <span>Total</span>
                <span className="eo-mono font-bold text-base">₹{total}{needsShippingQuote ? " + shipping" : ""}</span>
              </div>
              {needsShippingQuote ? (
                <>
                  <a
                    href={detailsComplete ? quoteWhatsAppLink() : "#"}
                    target={detailsComplete ? "_blank" : undefined}
                    rel="noreferrer"
                    onClick={(e) => {
                      if (!detailsComplete) {
                        e.preventDefault();
                        showToast("Fill in your name, phone and address first");
                      }
                    }}
                    className="w-full flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
                    style={{ background: detailsComplete ? "#25D366" : "#25D36677", cursor: detailsComplete ? "pointer" : "not-allowed" }}
                  >
                    <MessageCircle size={16} /> Send order on WhatsApp
                  </a>
                  <p className="text-[11px] text-center mt-3" style={{ color: "#2A201688" }}>
                    Big box! ({weightLabel}) Shipping for this weight is worked out by hand. Send your order and we'll reply on WhatsApp with the shipping charge and how to pay.
                  </p>
                </>
              ) : (
                <>
              <a
                    href="#"
                    onClick={(e) => {
                      e.preventDefault();
                      if (cart.length && addressComplete && !placing) placeOrder();
                    }}
                    className="w-full flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
                    style={{ background: cart.length && addressComplete ? "#3F6D3E" : "#3F6D3E55", cursor: cart.length && addressComplete ? "pointer" : "not-allowed" }}
                  >
                    <ShieldCheck size={16} /> {placing ? "Placing your order…" : `Place order & pay ₹${total}`}
                  </a>
                  
                  <p className="text-[11px] text-center mt-3" style={{ color: "#2A201666" }}>
                    {cart.length && !addressComplete ? "Fill in your delivery details to continue" : "You'll get an Order ID, then pay by UPI"}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
