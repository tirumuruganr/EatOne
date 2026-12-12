/* ------------------------------------------------------------------
   EAT ONE price list + shipping rules.
   Shared by the website (src/App.jsx) and the order API (api/orders.js),
   so the prices a customer sees are exactly the prices saved and invoiced.
   Change a price HERE and both update together.
------------------------------------------------------------------- */

/* ------------------------------------------------------------------
   PRODUCT DATA (from your backend)
------------------------------------------------------------------- */
/* ------------------------------------------------------------------
   DELIVERY CHARGES
------------------------------------------------------------------- */
export const deliveryCharges = {
  // Raised by Rs.20 on every slab (December 2026)
  bangalore: { "1kg": 100, "1.5kg": 140, "2kg": 180 },
  karnataka: { "1kg": 140, "1.5kg": 180, "2kg": 220 },
  southIndia: { "1kg": 160, "1.5kg": 200, "2kg": 240 },
  northIndiaMetro: { "1kg": 280, "1.5kg": 370, "2kg": null },
  northIndiaGeneral: { "1kg": 350, "1.5kg": 450, "2kg": null },
};

export const REGIONS = [
  { key: "bangalore", label: "Bangalore" },
  { key: "karnataka", label: "Karnataka (outside Bangalore)" },
  { key: "southIndia", label: "South India" },
  { key: "northIndiaMetro", label: "North India Metro (Mumbai/Delhi/Kolkata/Pune/Ahmedabad)" },
  { key: "northIndiaGeneral", label: "North India (other)" },
];

// North India Metro PIN code prefixes
export const metroPincodePrefixes = {
  mumbai: ["400"],
  delhi: ["110"],
  kolkata: ["700"],
  pune: ["411"],
  ahmedabad: ["380"],
};

// Get billable shipping weight band. Regions with a dedicated "500gm" rate get a finer band;
// regions without one keep 500g-950g grouped into the "1kg" band.
export function getShippingWeight(ladooWeightInGrams) {
  const grams = Number(ladooWeightInGrams);
  if (!Number.isFinite(grams) || grams <= 0) {
    throw new Error("Invalid order weight");
  }

  // Shipping slab rules:
  // 500g–950g => 1kg
  // 951g–1450g => 1.5kg
  // 1451g–2000g => 2kg
  if (grams <= 950) return "1kg";
  if (grams <= 1450) return "1.5kg";
  if (grams <= 2000) return "2kg";

  throw new Error("Order weight exceeds configured shipping slabs");
}

// Check if PIN code belongs to a North India Metro city
export function isMetroPincode(pincode) {
  const pin = String(pincode || "").trim();
  return pin.startsWith("400") || // Mumbai
         pin.startsWith("110") || // Delhi
         pin.startsWith("700") || // Kolkata
         pin.startsWith("411") || // Pune
         pin.startsWith("380");   // Ahmedabad
}

// Calculate delivery charge
export function calculateDeliveryCharge({ ladooWeightInGrams, pincode, region }) {
  let deliveryRegion = region;
  // Override North India General if PIN belongs to Metro
  if (region === "northIndiaGeneral" && isMetroPincode(pincode)) {
    deliveryRegion = "northIndiaMetro";
  }
  const hasFiveHundredGramTier = deliveryCharges[deliveryRegion]?.["500gm"] !== undefined;
  const shippingWeight = getShippingWeight(ladooWeightInGrams, hasFiveHundredGramTier);
  const deliveryCharge = deliveryCharges[deliveryRegion]?.[shippingWeight];
  if (deliveryCharge === undefined) {
    throw new Error("Invalid delivery region");
  }
  if (deliveryCharge === null) {
    throw new Error(`Delivery charge not configured for ${deliveryRegion} - ${shippingWeight}`);
  }
  return { ladooWeight: ladooWeightInGrams, shippingWeight, deliveryRegion, deliveryCharge };
}

// Parse a tier label like "500 gm" / "1.5 kg" into grams
export function parseTierGrams(label) {
  const match = label.trim().match(/^([\d.]+)\s*(gm|kg)$/i);
  if (!match) return 0;
  const value = parseFloat(match[1]);
  return match[2].toLowerCase() === "kg" ? value * 1000 : value;
}

// Infer delivery region automatically from a PIN code (standard Indian postal prefixes)
export function inferRegionFromPincode(pincode) {
  const pin = String(pincode || "").replace(/\D/g, "").slice(0, 6);
  if (pin.length !== 6) return null;

  const first3 = Number(pin.slice(0, 3));
  const first2 = Number(pin.slice(0, 2));

  if (pin.startsWith("560")) return "bangalore";
  if (first3 >= 560 && first3 <= 591) return "karnataka";

  // Tamil Nadu: 600000–669999 (635601 included)
  if (first2 >= 60 && first2 <= 66) return "southIndia";
  // Andhra Pradesh / Telangana
  if (first2 >= 50 && first2 <= 53) return "southIndia";
  // Kerala
  if (first2 >= 67 && first2 <= 69) return "southIndia";

  if (isMetroPincode(pin)) return "northIndiaMetro";
  return "northIndiaGeneral";
}

// category, ingredients, allergens and highlights are taken from eatone.store's product pages.
export const CATEGORIES = ["Nutrition laddoos", "Granola", "Nuts & seeds"];

export const products = [
  {
    id: 1,
    image: "/products/multi-nutrition.jpg",
    name: "Multi-Nutrition Ladoo",
    blurb: "A wholesome blend of seeds, nuts, dates and pure ghee for everyday nutrition.",
    category: "Nutrition laddoos",
    ingredients: "Flax seeds, pumpkin seeds, watermelon seeds, sunflower seeds, almonds, cashews, dates, pure ghee.",
    allergens: "Contains milk (ghee), almonds and cashews.",
    highlights: ["No added sugar or jaggery", "No preservatives", "Handmade in small batches"],
    accent: "terracotta",
    prices: [
      { quantity: "500 gm", price: 699, minLadoos: 33, maxLadoos: 35 },
      { quantity: "750 gm", price: 1049, minLadoos: 51, maxLadoos: 54 },
      { quantity: "1 kg", price: 1349, minLadoos: 66, maxLadoos: 70 },
      { quantity: "1.5 kg", price: 1999, minLadoos: 99, maxLadoos: 105 },
      { quantity: "2 kg", price: 2649, minLadoos: 132, maxLadoos: 140 },
      { quantity: "2.5 kg", price: 3349, minLadoos: 165, maxLadoos: 175 },
      { quantity: "3 kg", price: 3999, minLadoos: 198, maxLadoos: 210 },
      { quantity: "3.5 kg", price: 4649, minLadoos: 231, maxLadoos: 245 },
      { quantity: "4 kg", price: 5349, minLadoos: 264, maxLadoos: 280 },
      { quantity: "4.5 kg", price: 5999, minLadoos: 297, maxLadoos: 315 },
      { quantity: "5 kg", price: 6699, minLadoos: 330, maxLadoos: 350 },
    ],
  },
  {
    id: 2,
    image: "/products/extra-dry-fruit.jpg",
    name: "Multi-Nutrition Ladoo (Extra Dry Fruit)",
    blurb: "A premium blend enriched with extra dry fruits for enhanced nutrition and taste.",
    category: "Nutrition laddoos",
    ingredients: "Flax seeds, sesame seeds, pumpkin seeds, watermelon seeds, sunflower seeds, almonds, cashews, dates, walnuts, pistachios, makhana (fox nuts), pure ghee.",
    allergens: "Contains milk (ghee), almonds, cashews, walnuts, pistachios and sesame seeds.",
    highlights: ["No added sugar or jaggery", "No preservatives", "Enriched with extra dry fruits & makhana"],
    accent: "sage",
    prices: [
      { quantity: "500 gm", price: 799, minLadoos: 33, maxLadoos: 35 },
      { quantity: "750 gm", price: 1199, minLadoos: 51, maxLadoos: 54 },
      { quantity: "1 kg", price: 1549, minLadoos: 66, maxLadoos: 70 },
      { quantity: "1.5 kg", price: 2299, minLadoos: 99, maxLadoos: 105 },
      { quantity: "2 kg", price: 3049, minLadoos: 132, maxLadoos: 140 },
      { quantity: "2.5 kg", price: 3849, minLadoos: 165, maxLadoos: 175 },
      { quantity: "3 kg", price: 4599, minLadoos: 198, maxLadoos: 210 },
      { quantity: "3.5 kg", price: 5399, minLadoos: 231, maxLadoos: 245 },
      { quantity: "4 kg", price: 6149, minLadoos: 264, maxLadoos: 280 },
      { quantity: "4.5 kg", price: 6949, minLadoos: 297, maxLadoos: 315 },
      { quantity: "5 kg", price: 7699, minLadoos: 330, maxLadoos: 350 },
    ],
  },
  {
    id: 3,
    image: "/products/gond-poppy.jpg",
    name: "Post-Partum Gond-Poppy Ladoo",
    blurb: "A traditional, nutrient-rich recipe crafted for strength and nourishment.",
    category: "Nutrition laddoos",
    ingredients: "Gond (edible gum), cashews, almonds, walnuts, pistachios, makhana (fox nuts), dates, sesame seeds, flax seeds, pumpkin seeds, watermelon seeds, poppy seeds (khus khus), raisins, pure ghee.",
    allergens: "Contains milk (ghee), cashews, almonds, walnuts, pistachios, sesame seeds and poppy seeds.",
    highlights: ["No added sugar or jaggery", "No preservatives", "Traditional gond & poppy-seed recipe"],
    accent: "rust",
    prices: [
      { quantity: "500 gm", price: 899, minLadoos: 33, maxLadoos: 35 },
      { quantity: "750 gm", price: 1299, minLadoos: 51, maxLadoos: 54 },
      { quantity: "1 kg", price: 1699, minLadoos: 66, maxLadoos: 70 },
      { quantity: "1.5 kg", price: 2499, minLadoos: 99, maxLadoos: 105 },
      { quantity: "2 kg", price: 3349, minLadoos: 132, maxLadoos: 140 },
      { quantity: "2.5 kg", price: 4199, minLadoos: 165, maxLadoos: 175 },
      { quantity: "3 kg", price: 5049, minLadoos: 198, maxLadoos: 210 },
      { quantity: "3.5 kg", price: 5899, minLadoos: 231, maxLadoos: 245 },
      { quantity: "4 kg", price: 6749, minLadoos: 264, maxLadoos: 280 },
      { quantity: "4.5 kg", price: 7599, minLadoos: 297, maxLadoos: 315 },
      { quantity: "5 kg", price: 8449, minLadoos: 330, maxLadoos: 350 },
    ],
  },
  {
    id: 4,
    name: "Choco Hazelnut Sugar-Free Ladoo",
    image: "/products/chocolate-hazelnut-sugar-free.jpg",
    blurb: "Rich chocolate ladoos made with premium hazelnuts and unsweetened cocoa powder.",
    category: "Nutrition laddoos",
    ingredients: "Cashews, almonds, flax seeds, sunflower seeds, pumpkin seeds, watermelon seeds, walnuts, pistachios, sesame seeds, unsweetened cocoa powder, dates, hazelnuts.",
    allergens: "Contains cashews, almonds, walnuts, pistachios, hazelnuts and sesame seeds.",
    highlights: ["No added sugar or jaggery", "No preservatives", "Hazelnuts & unsweetened cocoa"],
    accent: "terracotta",
    prices: [
      { quantity: "500 gm", price: 949 },
      { quantity: "750 gm", price: 1429 },
      { quantity: "1 kg", price: 1799 },
      { quantity: "1.5 kg", price: 2699, minLadoos: 99, maxLadoos: 105 },
      { quantity: "2 kg", price: 3599, minLadoos: 132, maxLadoos: 140 },
      { quantity: "2.5 kg", price: 4499, minLadoos: 165, maxLadoos: 175 },
      { quantity: "3 kg", price: 5399, minLadoos: 198, maxLadoos: 210 },
      { quantity: "3.5 kg", price: 6299, minLadoos: 231, maxLadoos: 245 },
      { quantity: "4 kg", price: 7199, minLadoos: 264, maxLadoos: 280 },
      { quantity: "4.5 kg", price: 8099, minLadoos: 297, maxLadoos: 315 },
      { quantity: "5 kg", price: 8999, minLadoos: 330, maxLadoos: 350 },
    ],
  },
  {
    id: 5,
    name: "Hair Care Aliv Seed Ladoo",
    image: "/products/hair-care-aliv-seed.jpg",
    blurb: "Aliv (garden cress), flax, pumpkin and sesame seeds with almonds, walnuts, dates and warming spices.",
    category: "Nutrition laddoos",
    ingredients: "Aliv seeds (garden cress seeds), flax seeds, sunflower seeds, watermelon seeds, pumpkin seeds, white sesame seeds, fenugreek seeds, dates, pure ghee, almonds, walnuts, edible gum (gond), cardamom powder, dry ginger powder.",
    allergens: "Contains milk (ghee), almonds, walnuts and white sesame seeds.",
    highlights: ["No added sugar or jaggery", "No preservatives", "Aliv seeds & warming spices"],
    accent: "sage",
    prices: [
      { quantity: "500 gm", price: 799, minLadoos: 33, maxLadoos: 35 },
      { quantity: "750 gm", price: 1199, minLadoos: 51, maxLadoos: 54 },
      { quantity: "1 kg", price: 1549, minLadoos: 66, maxLadoos: 70 },
    ],
  },
  {
    id: 6,
    name: "Thyroid Wellness Ladoo",
    image: "/products/thyroid-wellness.jpg",
    blurb: "Brazil nuts with flax, pumpkin and sunflower seeds, almonds, walnuts, makhana and dates — handcrafted in small batches.",
    category: "Nutrition laddoos",
    ingredients: "Brazil nuts, flax seeds, pumpkin seeds, sunflower seeds, white sesame seeds, watermelon seeds, almonds, walnuts, makhana (fox nuts), aliv (garden cress) seeds, dates, cardamom powder, dry ginger powder.",
    allergens: "Contains Brazil nuts, almonds, walnuts and white sesame seeds.",
    highlights: ["No added sugar or jaggery", "No preservatives", "Handcrafted with Brazil nuts"],
    accent: "rust",
    prices: [
      { quantity: "500 gm", price: 899 },
      { quantity: "750 gm", price: 1349 },
      { quantity: "1 kg", price: 1699 },
    ],
  },
  {
    id: 7,
    name: "Wedding Glow Ladoo",
    image: "/products/wedding-glow.jpg",
    blurb: "A nourishing blend of aliv, black sesame and flax seeds with almonds, walnuts, makhana and dates.",
    category: "Nutrition laddoos",
    ingredients: "Aliv seeds, flax seeds, black sesame seeds, pumpkin seeds, watermelon seeds, sunflower seeds, fenugreek seeds, makhana (fox nuts), almonds, walnuts, dates, cardamom powder, ginger powder.",
    allergens: "Contains almonds, walnuts and black sesame seeds.",
    highlights: ["No added sugar or jaggery", "No preservatives"],
    accent: "terracotta",
    prices: [
      { quantity: "500 gm", price: 899, minLadoos: 33, maxLadoos: 35 },
      { quantity: "750 gm", price: 1349, minLadoos: 51, maxLadoos: 54 },
      { quantity: "1 kg", price: 1699, minLadoos: 66, maxLadoos: 70 },
    ],
  },
  {
    id: 8,
    name: "Weight-Management Granola",
    image: "/products/granola.jpg",
    blurb: "Homemade granola with oats, seeds, nuts and honey — enjoy it with milk, curd, yogurt or a smoothie bowl.",
    category: "Granola",
    ingredients: "Rolled oats, sunflower seeds, pumpkin seeds, watermelon seeds, flax seeds, almonds, walnuts, black raisins, honey, cinnamon powder.",
    allergens: "Contains oats, almonds, walnuts and honey.",
    highlights: ["No added refined sugar or preservatives", "Handmade in small batches", "Enjoy with milk, curd, yogurt or smoothie bowls"],
    accent: "sage",
    prices: [
      { quantity: "500 gm", price: 699 },
      { quantity: "750 gm", price: 1049 },
      { quantity: "1 kg", price: 1349 },
    ],
  },
  {
    id: 9,
    name: "Biotin Powder",
    image: "/products/biotin-powder.jpg",
    blurb: "A finely ground blend of premium nuts, seeds and dry fruits — no added sugar or jaggery, no preservatives.",
    category: "Nuts & seeds",
    ingredients: "Pumpkin seeds, watermelon seeds, flax seeds, sunflower seeds, almonds, cashews, walnuts, pistachios, aliv (garden cress) seeds, sesame seeds, dry dates, makhana (fox nuts).",
    allergens: "Contains almonds, cashews, walnuts, pistachios and sesame seeds.",
    highlights: ["No added sugar or jaggery", "No preservatives", "Finely ground nut, seed & dry-fruit blend"],
    accent: "rust",
    prices: [
      { quantity: "500 gm", price: 899 },
      { quantity: "750 gm", price: 1349 },
      { quantity: "1 kg", price: 1749 },
    ],
  },
];

/* ------------------------------------------------------------------
   Price a cart on the server. Never trusts prices sent by the browser:
   only productId, size label and quantity are taken from the request.
------------------------------------------------------------------- */
export function priceOrder({ cart, pincode }) {
  if (!Array.isArray(cart) || cart.length === 0) throw new Error("Your box is empty.");
  if (cart.length > 50) throw new Error("Too many different items in one order.");

  const items = cart.map((line) => {
    const product = products.find((p) => p.id === Number(line?.productId));
    if (!product) throw new Error("A product in your box is no longer available.");
    const tier = product.prices.find((t) => t.quantity === line?.tierLabel);
    if (!tier) throw new Error(`Size ${line?.tierLabel} is not available for ${product.name}.`);
    const qty = Number(line?.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) throw new Error("Invalid quantity.");
    return {
      productId: product.id,
      description: product.name,
      category: "Nutrition",
      size: tier.quantity,
      qty,
      unitPrice: tier.price,
      quantity: `${tier.quantity} × ${qty}`, // label used on the invoice
      amount: tier.price * qty,
    };
  });

  const itemsTotal = items.reduce((sum, i) => sum + i.amount, 0);
  const grams = items.reduce((sum, i) => sum + parseTierGrams(i.size) * i.qty, 0);
  const pin = String(pincode || "").trim();
  if (!/^[1-9]\d{5}$/.test(pin)) throw new Error("Enter a valid 6-digit delivery pincode.");
  const region = inferRegionFromPincode(pin);
  const shipping = calculateDeliveryCharge({ ladooWeightInGrams: grams, pincode: pin, region });

  return {
    items,
    itemsTotal,
    shippingAmount: shipping.deliveryCharge,
    shippingWeight: shipping.shippingWeight,
    total: itemsTotal + shipping.deliveryCharge,
  };
}
