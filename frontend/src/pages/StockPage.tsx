import { useEffect, useState } from "react";
import { api, StockLevel } from "../api/client";

export default function StockPage() {
  const [stock, setStock] = useState<StockLevel[]>([]);
  const [error, setError] = useState("");
  const [active, setActive] = useState<{ id: number; mode: "sell" | "restock" } | null>(null);
  const [qty, setQty] = useState("");

  const load = () => api.inventory.stock().then(setStock).catch(() => setError("Failed to load stock levels"));

  useEffect(() => { load(); }, []);

  const dismiss = () => { setActive(null); setQty(""); };

  const handleConfirm = async (sausageId: number, mode: "sell" | "restock") => {
    if (!qty || parseFloat(qty) <= 0) return;
    await api.inventory.addEntry({ sausage_id: sausageId, quantity: parseFloat(qty), change_type: mode === "sell" ? "sale" : "restock", note: "" });
    dismiss();
    load();
  };

  if (error) return <p className="text-red-400 font-medium">{error}</p>;

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-100 mb-6">Current Stock</h1>
      <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-blue-950 border-b border-blue-800">
            <tr>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Sausage</th>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Quantity</th>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Unit</th>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Price / Unit</th>
              <th className="px-6 py-3 text-right font-semibold text-gray-400">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-blue-800">
            {stock.map(({ sausage, quantity }) => (
              <tr key={sausage.id} className="hover:bg-blue-800 transition-colors">
                <td className="px-6 py-4 font-medium text-gray-100">{sausage.name}</td>
                <td className={`px-6 py-4 font-semibold ${quantity <= 0 ? "text-red-400" : "text-green-400"}`}>
                  {quantity}
                </td>
                <td className="px-6 py-4 text-gray-400">{sausage.unit}</td>
                <td className="px-6 py-4 text-gray-400">€{sausage.price_per_unit.toFixed(2)}</td>
                <td className="px-6 py-4 text-right">
                  {active?.id === sausage.id ? (
                    <div className="flex items-center gap-2 justify-end">
                      <span className="text-xs text-gray-500 font-medium">{active.mode === "sell" ? "Sell" : "Restock"}:</span>
                      <input
                        autoFocus
                        type="number"
                        min="0.01"
                        step="0.01"
                        placeholder="Qty"
                        value={qty}
                        onChange={e => setQty(e.target.value)}
                        onKeyDown={e => { if (e.key === "Enter") handleConfirm(sausage.id, active.mode); if (e.key === "Escape") dismiss(); }}
                        className={`w-20 bg-blue-800 text-gray-100 border rounded-lg px-2 py-1 text-sm focus:outline-none focus:ring-2 ${active.mode === "sell" ? "border-orange-500 focus:ring-orange-400" : "border-green-500 focus:ring-green-400"}`}
                      />
                      <button
                        onClick={() => handleConfirm(sausage.id, active.mode)}
                        className={`text-white text-xs font-medium px-3 py-1.5 rounded-lg transition-colors ${active.mode === "sell" ? "bg-orange-500 hover:bg-orange-600" : "bg-green-600 hover:bg-green-700"}`}
                      >
                        Confirm
                      </button>
                      <button onClick={dismiss} className="text-gray-400 hover:text-gray-600 text-xs px-2 py-1.5 transition-colors">
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2 justify-end">
                      <button
                        onClick={() => { setActive({ id: sausage.id, mode: "restock" }); setQty(""); }}
                        className="bg-green-600 hover:bg-green-700 text-white text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
                      >
                        Restock
                      </button>
                      <button
                        onClick={() => { setActive({ id: sausage.id, mode: "sell" }); setQty(""); }}
                        disabled={quantity <= 0}
                        className="bg-orange-500 hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
                      >
                        Sell
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {stock.length === 0 && (
          <p className="text-center text-gray-500 py-10">No stock data available.</p>
        )}
      </div>
    </div>
  );
}
