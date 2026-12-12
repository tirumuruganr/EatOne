import React, { useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Package, Truck, CreditCard } from "lucide-react";
import { trackOrder } from "./orderApi.js";
import { COURIERS, findCourier, cleanTrackingId } from "./shared/couriers.js";
import { WHATSAPP_NUMBER } from "./shared/business.js";

const CREAM = "#F8F3E9";
const DARK = "#2A2016";
const MUTED = "#2A201699";
const GREEN = "#3F6D3E";
const ORANGE = "#CB6A35";

const when = (iso) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

// Opens the courier's official tracking page. If that page can't take the number
// in its link, the number is copied first so the customer can paste it.
async function openCourier(courier, trackingId, onNote) {
  const id = cleanTrackingId(trackingId);
  if (id && !courier.prefillsNumber) {
    const copied = await copy(id);
    onNote(copied
      ? `Tracking number ${id} copied. Paste it into ${courier.name}'s tracking box.`
      : `Type ${id} into ${courier.name}'s tracking box.`);
  }
  window.open(courier.url(id), "_blank", "noopener");
}

function Step({ done, icon: Icon, title, detail }) {
  return (
    <div className="flex gap-3">
      <div className="h-9 w-9 shrink-0 rounded-full flex items-center justify-center" style={{ background: done ? GREEN : "#2A201614", color: done ? "white" : MUTED }}>
        {done ? <Check size={17} /> : <Icon size={16} />}
      </div>
      <div className="pt-1.5">
        <div className="text-sm font-semibold" style={{ color: done ? DARK : MUTED }}>{title}</div>
        {detail && <div className="text-xs mt-0.5" style={{ color: MUTED }}>{detail}</div>}
      </div>
    </div>
  );
}

export default function TrackOrder() {
  const params = new URLSearchParams(window.location.search);
  const [orderId, setOrderId] = useState((params.get("order") || "").toUpperCase());
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState("");
  const [ownNumber, setOwnNumber] = useState("");

  useEffect(() => { document.title = "Track your order · EAT ONE"; }, []);

  const lookUp = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError("");
      setNote("");
      setOrder(await trackOrder({ orderId: orderId.trim(), phone }));
    } catch (err) {
      setOrder(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const courier = order ? findCourier(order.courier) : null;
  const paid = order?.paymentStatus === "paid";
  const shipped = !!order?.trackingId;

  return (
    <div className="min-h-screen" style={{ background: CREAM, color: DARK, fontFamily: "'Inter', sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600&family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500;600&display=swap');
        .eo-display { font-family: 'Playfair Display', serif; } .eo-mono { font-family: 'IBM Plex Mono', monospace; }
        .eo-input { background: #FFFFFF; border: 1px solid #2A201622; border-radius: 10px; padding: 11px 13px; font-size: 14px; width: 100%; }
        .eo-input:focus { outline: none; border-color: ${ORANGE}; }`}</style>

      <header className="border-b" style={{ borderColor: "#2A201618" }}>
        <div className="max-w-xl mx-auto px-5 py-3.5 flex items-center justify-between">
          <a href="/" aria-label="EAT ONE home"><img src="/eatone-logo.png" alt="EAT ONE" className="h-8 object-contain" /></a>
          <a href="/" className="text-sm font-medium" style={{ color: ORANGE }}>Shop</a>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-5 py-10">
        <h1 className="eo-display text-3xl md:text-4xl">Track your order</h1>
        <p className="text-sm mt-2" style={{ color: MUTED }}>Enter the Order ID from your WhatsApp message and the phone number you ordered with.</p>

        <form onSubmit={lookUp} className="mt-6 space-y-3">
          <input className="eo-input eo-mono" placeholder="EO-ORD-00012" value={orderId} onChange={(e) => setOrderId(e.target.value.toUpperCase())} aria-label="Order ID" />
          <input className="eo-input" inputMode="numeric" placeholder="10-digit phone number" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d+ ]/g, ""))} aria-label="Phone number" />
          <button type="submit" disabled={loading || !orderId || phone.replace(/\D/g, "").length < 10} className="w-full rounded-full py-3 text-sm font-semibold text-white disabled:opacity-40" style={{ background: DARK }}>
            {loading ? "Finding your order…" : "Find my order"}
          </button>
          {error && <p className="text-sm" style={{ color: "#B3261E" }}>{error}</p>}
        </form>

        {order && (
          <section className="mt-8 rounded-3xl bg-white p-6 shadow-sm" aria-live="polite">
            <div className="text-xs font-semibold tracking-widest uppercase" style={{ color: GREEN }}>Hi {order.name}</div>
            <div className="eo-mono text-lg font-bold mt-1">{order.orderId}</div>
            <div className="text-xs mt-1" style={{ color: MUTED }}>{(order.items || []).map((i) => `${i.description} (${i.quantity})`).join(", ")}</div>

            <div className="mt-5 space-y-4">
              <Step done icon={Package} title="Order placed" detail={when(order.orderedAt)} />
              <Step
                done={paid}
                icon={CreditCard}
                title={paid ? "Payment confirmed" : order.paymentStatus === "utr_submitted" ? "Checking your payment" : "Waiting for payment"}
                detail={paid ? `Invoice ${order.invoiceId} · ${when(order.paidAt)}` : order.paymentStatus === "utr_submitted" ? "We've got your UTR and will confirm shortly." : "Pay by UPI and enter your UTR to confirm."}
              />
              <Step
                done={shipped}
                icon={Truck}
                title={shipped ? `Shipped with ${courier?.name || order.courier}` : "Not shipped yet"}
                detail={shipped ? when(order.shippedAt) : paid ? "We'll send your tracking number on WhatsApp as soon as it ships." : ""}
              />
            </div>

            {shipped && courier && (
              <div className="mt-6 rounded-2xl p-4" style={{ background: CREAM, borderLeft: `5px solid ${courier.color}` }}>
                <div className="text-lg font-bold" style={{ color: courier.color }}>{courier.name}</div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs" style={{ color: MUTED }}>Tracking number</span>
                  <span className="eo-mono font-semibold">{order.trackingId}</span>
                  <button type="button" onClick={async () => setNote((await copy(order.trackingId)) ? "Tracking number copied." : order.trackingId)} aria-label="Copy tracking number"><Copy size={14} /></button>
                </div>
                <button
                  type="button"
                  onClick={() => openCourier(courier, order.trackingId, setNote)}
                  className="mt-3 w-full flex items-center justify-center gap-2 rounded-full py-3 text-sm font-semibold text-white"
                  style={{ background: courier.color }}
                >
                  {courier.prefillsNumber ? `Track on ${courier.name}` : `Copy number & open ${courier.name}`} <ExternalLink size={15} />
                </button>
                {!courier.prefillsNumber && (
                  <p className="text-xs mt-2" style={{ color: MUTED }}>{courier.name}'s site doesn't accept tracking links, so paste the number into its tracking box.</p>
                )}
              </div>
            )}
          </section>
        )}

        {note && <p className="mt-4 text-sm rounded-xl p-3 bg-white" role="status">{note}</p>}

        {/* All couriers */}
        <section className="mt-12">
          <h2 className="eo-display text-xl">Already have a tracking number?</h2>
          <p className="text-sm mt-1" style={{ color: MUTED }}>Pick the courier from your WhatsApp message to open its official tracking page.</p>
          <input
            className="eo-input eo-mono mt-4"
            placeholder="Tracking number (optional)"
            value={ownNumber}
            onChange={(e) => setOwnNumber(cleanTrackingId(e.target.value))}
            aria-label="Tracking number"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
            {COURIERS.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => openCourier(c, ownNumber, setNote)}
                className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 text-left shadow-sm border-l-4 hover:shadow-md transition"
                style={{ borderLeftColor: c.color }}
              >
                <span>
                  <span className="block font-semibold" style={{ color: c.color }}>{c.name}</span>
                  <span className="block text-xs" style={{ color: MUTED }}>{c.note}</span>
                </span>
                <ExternalLink size={16} color={MUTED} />
              </button>
            ))}
          </div>
          <p className="text-xs mt-4" style={{ color: MUTED }}>
            Questions about your parcel? <a className="underline" href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noreferrer">Message us on WhatsApp</a>.
          </p>
        </section>
      </main>
    </div>
  );
}
