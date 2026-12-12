import React, { useState, useMemo, useRef } from "react";
import { createOrder } from "./orderApi.js";
import {
  Leaf, Flame, Heart, Sparkles, Check, Plus, Minus, X,
  MessageCircle, ChevronDown, ChevronUp, ShoppingBag, Nut, Phone, MapPin, ShieldCheck, Play, ArrowRight, Star, Menu
} from "lucide-react";

/* ------------------------------------------------------------------
   EDIT THESE BEFORE GOING LIVE
------------------------------------------------------------------- */
const WHATSAPP_NUMBER = "918618401072"; // WhatsApp business number, +91 country code included
const WHATSAPP_DISPLAY = "+91 86184 01072";
const BRAND_INSTAGRAM = "https://www.instagram.com/eat.one1/";
const BRAND_LOGO = "https://eatone.vercel.app/assets/eatone-logo-DhlRZS1v.png";
const LADOO_IMAGE = "https://eatone.vercel.app/assets/ladoo-real-BUc1IaPf.png";
const BOWL_IMAGE = "https://eatone.vercel.app/assets/ladoo-bowl-D35IW5oU.jpg";
const FSSAI_NUMBER = "21226008002884";

/* ------------------------------------------------------------------
   PRODUCT DATA (from your backend)
------------------------------------------------------------------- */
/* ------------------------------------------------------------------
   DELIVERY CHARGES
------------------------------------------------------------------- */
const deliveryCharges = {
  bangalore: { "1kg": 80, "1.5kg": 120, "2kg": 160 },
  karnataka: { "1kg": 120, "1.5kg": 160, "2kg": 200 },
  southIndia: { "1kg": 140, "1.5kg": 180, "2kg": 220 },
  northIndiaMetro: { "1kg": 260, "1.5kg": 350, "2kg": null },
  northIndiaGeneral: { "1kg": 330, "1.5kg": 430, "2kg": null },
};

const REGIONS = [
  { key: "bangalore", label: "Bangalore" },
  { key: "karnataka", label: "Karnataka (outside Bangalore)" },
  { key: "southIndia", label: "South India" },
  { key: "northIndiaMetro", label: "North India Metro (Mumbai/Delhi/Kolkata/Pune/Ahmedabad)" },
  { key: "northIndiaGeneral", label: "North India (other)" },
];

// North India Metro PIN code prefixes
const metroPincodePrefixes = {
  mumbai: ["400"],
  delhi: ["110"],
  kolkata: ["700"],
  pune: ["411"],
  ahmedabad: ["380"],
};

// Get billable shipping weight band. Regions with a dedicated "500gm" rate get a finer band;
// regions without one keep 500g-950g grouped into the "1kg" band.
function getShippingWeight(ladooWeightInGrams) {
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
function isMetroPincode(pincode) {
  const pin = String(pincode || "").trim();
  return pin.startsWith("400") || // Mumbai
         pin.startsWith("110") || // Delhi
         pin.startsWith("700") || // Kolkata
         pin.startsWith("411") || // Pune
         pin.startsWith("380");   // Ahmedabad
}

// Calculate delivery charge
function calculateDeliveryCharge({ ladooWeightInGrams, pincode, region }) {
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
