import { useEffect, useState } from "react";
import { api, Sausage, StockLevel, DISCOUNT_PCT } from "../api/client";

const KEY_ROWS = [
  ["7", "8", "9"],
  ["4", "5", "6"],
  ["1", "2", "3"],
  ["C", "0", "⌫"],
];

export default function SellPage() {
  const [stock, setStock] = useState<StockLevel[]>([]);
  const [selected, setSelected] = useState<Sausage | null>(null);
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [discarding, setDiscarding] = useState(false);

  const load = () => api.inventory.stock().then(setStock);
  useEffect(() => { load(); }, []);

  const currentStock = stock.find(s => s.sausage.id === selected?.id);
  const currentWeight = currentStock?.weight_grams ?? 0;
  const isNearExpiry = (currentStock?.near_expiry_grams ?? 0) >= currentWeight && currentWeight > 0;
  const effectivePrice = (sausage: Sausage, nearExpiry: boolean) =>
    nearExpiry ? sausage.sales_price * (1 - DISCOUNT_PCT / 100) : sausage.sales_price;

  const handleDiscard = async () => {
    setDiscarding(true);
    const { discarded } = await api.pieces.discardExpired();
    setStatus({ ok: true, msg: `Discarded ${discarded} expired piece${discarded !== 1 ? "s" : ""}` });
    setDiscarding(false);
    load();
  };

  const totalExpired = stock.reduce((sum, s) => sum + s.expired_grams, 0);

  const handleKey = (k: string) => {
    setStatus(null);
    if (k === "⌫") {
      setInput(v => v.slice(0, -1));
    } else if (k === "C") {
      setInput("");
    } else {
      if (input.length >= 4) return;
      setInput(v => (v === "0" ? k : v + k));
    }
  };

  const handleSell = async () => {
    if (!selected) return;
    const grams = parseFloat(input);
    if (!grams || grams <= 0) { setStatus({ ok: false, msg: "Enter a valid weight." }); return; }
    if (grams > currentWeight) { setStatus({ ok: false, msg: "Not enough stock." }); return; }
    await api.pieces.sell(selected.id, grams);
    setStatus({ ok: true, msg: `Sold ${grams}g of ${selected.name}` });
    setInput("");
    load();
  };

  const displayValue = input || "0";
  const sellingNearExpiry = isNearExpiry && parseFloat(input) > 0 && !!selected;
  const price = selected && parseFloat(input) > 0
    ? (parseFloat(input) / 1000 * effectivePrice(selected, isNearExpiry)).toFixed(2)
    : null;

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-100 mb-6">Sell Sausages</h1>

      {status && (
        <div className={`mb-4 px-4 py-3 rounded-lg text-sm font-medium ${status.ok ? "bg-green-900 text-green-300 border border-green-700" : "bg-red-900 text-red-300 border border-red-700"}`}>
          {status.msg}
        </div>
      )}

      {totalExpired > 0 && (
        <div className="mb-4 px-4 py-3 rounded-lg text-sm font-medium bg-red-950 text-red-300 border border-red-800 flex items-center justify-between">
          <span>⚠ {(totalExpired / 1000).toFixed(1)} kg of expired stock across all sausages</span>
          <button
            onClick={handleDiscard}
            disabled={discarding}
            className="ml-4 px-3 py-1 bg-red-700 hover:bg-red-600 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors"
          >
            {discarding ? "Discarding…" : "Discard All Expired"}
          </button>
        </div>
      )}

      <div className="flex gap-6">
        {/* Left: sausage grid */}
        <div className="flex-1">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Select Sausage</p>
          <div className="grid grid-cols-2 gap-2">
            {stock.map(({ sausage, weight_grams, near_expiry_grams, expired_grams }) => {
              const allNearExpiry = near_expiry_grams >= weight_grams && weight_grams > 0;
              const discountedPrice = effectivePrice(sausage, allNearExpiry);
              return (
                <button
                  key={sausage.id}
                  onClick={() => { setSelected(sausage); setInput(""); setStatus(null); }}
                  className={`text-left px-4 py-3 rounded-xl border transition-all ${
                    selected?.id === sausage.id
                      ? "bg-rose-700 border-rose-500 text-white shadow-lg shadow-rose-900/50"
                      : "bg-blue-900 border-blue-700 text-gray-200 hover:bg-blue-800 hover:border-blue-600"
                  } ${weight_grams <= 0 ? "opacity-50" : ""}`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-sm truncate">{sausage.name}</span>
                    {near_expiry_grams > 0 && (
                      <span className="text-xs px-1.5 py-0.5 bg-orange-700 text-orange-200 rounded font-medium shrink-0">
                        -{DISCOUNT_PCT}%
                      </span>
                    )}
                    {expired_grams > 0 && (
                      <span className="text-xs px-1.5 py-0.5 bg-red-900 text-red-300 rounded font-medium shrink-0">exp</span>
                    )}
                  </div>
                  <div className={`text-xs mt-0.5 ${weight_grams <= 0 ? "text-red-400" : "text-gray-400"}`}>
                    {weight_grams <= 0
                      ? "Out of stock"
                      : allNearExpiry
                        ? <span className="text-orange-300">{weight_grams}g · <s className="opacity-60">€{sausage.sales_price.toFixed(2)}</s> €{discountedPrice.toFixed(2)}/kg</span>
                        : `${weight_grams}g · €${sausage.sales_price.toFixed(2)}/kg`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: keypad */}
        <div className="w-56 flex flex-col gap-4">
          {/* Display */}
          <div className="bg-blue-950 border border-blue-800 rounded-xl p-4">
            <p className="text-xs text-gray-500 mb-1">{selected ? selected.name : "No sausage selected"}</p>
            <p className="text-3xl font-bold text-gray-100 text-right tracking-wider">
              {displayValue} <span className="text-base text-gray-400">g</span>
            </p>
            {price && (
              <div className="text-right mt-1">
                {sellingNearExpiry && (
                  <p className="text-orange-400 text-xs">
                    <s className="opacity-60">€{(parseFloat(input) / 1000 * selected!.sales_price).toFixed(2)}</s>
                    {" "}{DISCOUNT_PCT}% off
                  </p>
                )}
                <p className="text-green-400 text-sm font-semibold">€{price}</p>
              </div>
            )}
          </div>

          {/* Keypad */}
          <div className="grid grid-cols-3 gap-2">
            {KEY_ROWS.flat().map(k => (
              <button
                key={k}
                onClick={() => handleKey(k)}
                className={`py-4 rounded-xl font-semibold text-lg transition-colors border ${
                  k === "⌫"
                    ? "bg-blue-800 hover:bg-blue-700 text-red-400 border-blue-700"
                    : k === "C"
                    ? "bg-blue-800 hover:bg-blue-700 text-orange-400 border-blue-700"
                    : "bg-blue-900 hover:bg-blue-800 text-gray-100 border-blue-700"
                }`}
              >
                {k}
              </button>
            ))}
          </div>

          {/* Sell button */}
          <button
            onClick={handleSell}
            disabled={!selected || !input || parseFloat(input) <= 0}
            className="w-full py-4 bg-rose-700 hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xl rounded-xl border border-rose-600 transition-colors shadow-lg shadow-rose-900/40"
          >
            Sell
          </button>
        </div>
      </div>
    </div>
  );
}
