import { useEffect, useState } from "react";
import { api, Sausage, StockLevel } from "../api/client";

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

  const load = () => api.inventory.stock().then(setStock);
  useEffect(() => { load(); }, []);

  const currentStock = stock.find(s => s.sausage.id === selected?.id)?.quantity ?? 0;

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
    const qty = parseInt(input);
    if (!qty || qty <= 0) { setStatus({ ok: false, msg: "Enter a valid quantity." }); return; }
    if (qty > currentStock) { setStatus({ ok: false, msg: "Not enough stock." }); return; }
    await api.pieces.sell(selected.id, qty);
    setStatus({ ok: true, msg: `Sold ${qty} pcs of ${selected.name}` });
    setInput("");
    load();
  };

  const displayValue = input || "0";
  const price = selected && parseInt(input) > 0 ? (parseInt(input) * selected.price_per_unit).toFixed(2) : null;

  return (
    <div className="max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-100 mb-6">Sell Sausages</h1>

      {status && (
        <div className={`mb-4 px-4 py-3 rounded-lg text-sm font-medium ${status.ok ? "bg-green-900 text-green-300 border border-green-700" : "bg-red-900 text-red-300 border border-red-700"}`}>
          {status.msg}
        </div>
      )}

      <div className="flex gap-6">
        {/* Left: sausage grid */}
        <div className="flex-1">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Select Sausage</p>
          <div className="grid grid-cols-2 gap-2">
            {stock.map(({ sausage, quantity }) => (
              <button
                key={sausage.id}
                onClick={() => { setSelected(sausage); setInput(""); setStatus(null); }}
                className={`text-left px-4 py-3 rounded-xl border transition-all ${
                  selected?.id === sausage.id
                    ? "bg-rose-700 border-rose-500 text-white shadow-lg shadow-rose-900/50"
                    : "bg-blue-900 border-blue-700 text-gray-200 hover:bg-blue-800 hover:border-blue-600"
                } ${quantity <= 0 ? "opacity-50" : ""}`}
              >
                <div className="font-semibold text-sm truncate">{sausage.name}</div>
                <div className={`text-xs mt-0.5 ${quantity <= 0 ? "text-red-400" : "text-gray-400"}`}>
                  {quantity <= 0 ? "Out of stock" : `${quantity} pcs · €${sausage.price_per_unit.toFixed(2)}/pcs`}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: keypad */}
        <div className="w-56 flex flex-col gap-4">
          {/* Display */}
          <div className="bg-blue-950 border border-blue-800 rounded-xl p-4">
            <p className="text-xs text-gray-500 mb-1">{selected ? selected.name : "No sausage selected"}</p>
            <p className="text-3xl font-bold text-gray-100 text-right tracking-wider">
              {displayValue} <span className="text-base text-gray-400">pcs</span>
            </p>
            {price && (
              <p className="text-right text-green-400 text-sm font-semibold mt-1">€{price}</p>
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
            disabled={!selected || !input || parseInt(input) <= 0}
            className="w-full py-4 bg-rose-700 hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xl rounded-xl border border-rose-600 transition-colors shadow-lg shadow-rose-900/40"
          >
            Sell
          </button>
        </div>
      </div>
    </div>
  );
}
