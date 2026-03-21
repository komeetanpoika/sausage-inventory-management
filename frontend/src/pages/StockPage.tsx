import { useEffect, useState } from "react";
import { api, StockLevel, SausagePiece } from "../api/client";

const NEAR_EXPIRY_DAYS = 3;

function daysUntil(dateStr: string): number {
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
}

function expiryBadge(dateStr: string) {
  const days = daysUntil(dateStr);
  if (days < 0)  return <span className="text-xs px-2 py-0.5 rounded-full bg-red-900 text-red-300 font-medium">Expired</span>;
  if (days <= NEAR_EXPIRY_DAYS) return <span className="text-xs px-2 py-0.5 rounded-full bg-orange-900 text-orange-300 font-medium">Expires in {days}d</span>;
  return <span className="text-xs px-2 py-0.5 rounded-full bg-blue-950 text-gray-400 font-medium">{days}d left</span>;
}

export default function StockPage() {
  const [stock, setStock] = useState<StockLevel[]>([]);
  const [error, setError] = useState("");
  const [active, setActive] = useState<number | null>(null);
  const [qty, setQty] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [piecesMap, setPiecesMap] = useState<Record<number, SausagePiece[]>>({});
  const [loadingId, setLoadingId] = useState<number | null>(null);

  const load = () => api.inventory.stock().then(setStock).catch((err) => { console.error(err); setError("Failed to load stock levels"); });

  useEffect(() => { load(); }, []);

  const dismiss = () => { setActive(null); setQty(""); };

  const handleConfirm = async (sausageId: number) => {
    const n = parseInt(qty);
    if (!n || n <= 0) return;
    await api.pieces.sell(sausageId, n);
    dismiss();
    load();
    // Refresh expanded pieces if open
    if (expandedId === sausageId) loadPieces(sausageId, true);
  };

  const loadPieces = async (sausageId: number, force = false) => {
    if (!force && piecesMap[sausageId]) return;
    setLoadingId(sausageId);
    const pieces = await api.pieces.list({ sausage_id: sausageId, status: "in_stock" });
    setPiecesMap(m => ({ ...m, [sausageId]: pieces }));
    setLoadingId(null);
  };

  const toggleExpand = (sausageId: number) => {
    if (expandedId === sausageId) {
      setExpandedId(null);
    } else {
      setExpandedId(sausageId);
      loadPieces(sausageId);
    }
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
              <th className="text-left px-6 py-3 font-semibold text-gray-400">In Stock (g)</th>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Price / kg</th>
              <th className="px-6 py-3 text-right font-semibold text-gray-400">Actions</th>
            </tr>
          </thead>
          <tbody>
            {stock.map(({ sausage, weight_grams, near_expiry_grams }) => {
              const isExpanded = expandedId === sausage.id;
              const pieces = piecesMap[sausage.id] ?? [];

              return (
                <>
                  <tr key={sausage.id} className={`border-t border-blue-800 transition-colors ${isExpanded ? "bg-blue-800" : "hover:bg-blue-800"}`}>
                    {/* Clickable sausage name */}
                    <td className="px-6 py-4">
                      <button
                        onClick={() => toggleExpand(sausage.id)}
                        className="flex items-center gap-2 font-medium text-gray-100 hover:text-white transition-colors text-left"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className={`h-3.5 w-3.5 text-gray-400 transition-transform shrink-0 ${isExpanded ? "rotate-90" : ""}`}
                          fill="none" viewBox="0 0 24 24" stroke="currentColor"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                        {sausage.name}
                        {near_expiry_grams > 0 && (
                          <span className="text-xs px-1.5 py-0.5 bg-orange-800 text-orange-200 rounded font-medium">
                            {(near_expiry_grams / 1000).toFixed(1)}kg expiring soon
                          </span>
                        )}
                      </button>
                    </td>
                    <td className={`px-6 py-4 font-semibold ${weight_grams <= 0 ? "text-red-400" : "text-green-400"}`}>
                      {weight_grams}g
                    </td>
                    <td className="px-6 py-4 text-gray-400">€{sausage.sales_price.toFixed(2)}/kg</td>
                    <td className="px-6 py-4 text-right">
                      {active === sausage.id ? (
                        <div className="flex items-center gap-2 justify-end">
                          <span className="text-xs text-gray-500 font-medium">Sell (g):</span>
                          <input
                            autoFocus
                            type="number" min="1" step="1" placeholder="grams"
                            value={qty}
                            onChange={e => setQty(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") handleConfirm(sausage.id); if (e.key === "Escape") dismiss(); }}
                            className="w-20 bg-blue-800 text-gray-100 border border-orange-500 rounded-lg px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                          />
                          <button onClick={() => handleConfirm(sausage.id)} className="bg-orange-500 hover:bg-orange-600 text-white text-xs font-medium px-3 py-1.5 rounded-lg transition-colors">
                            Confirm
                          </button>
                          <button onClick={dismiss} className="text-gray-400 hover:text-gray-200 text-xs px-2 py-1.5 transition-colors">
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => { setActive(sausage.id); setQty(""); }}
                          disabled={weight_grams <= 0}
                          className="bg-orange-500 hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium px-3 py-1.5 rounded-lg transition-colors"
                        >
                          Sell
                        </button>
                      )}
                    </td>
                  </tr>

                  {/* Expanded pieces panel */}
                  {isExpanded && (
                    <tr key={`${sausage.id}-pieces`} className="border-t border-blue-700">
                      <td colSpan={4} className="bg-blue-950 px-6 py-4">
                        {loadingId === sausage.id ? (
                          <p className="text-sm text-gray-500">Loading pieces…</p>
                        ) : pieces.length === 0 ? (
                          <p className="text-sm text-gray-500">No pieces in stock.</p>
                        ) : (
                          <>
                            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">
                              {pieces.length} piece{pieces.length !== 1 ? "s" : ""} in stock
                            </p>
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                              {pieces.map(p => (
                                <div key={p.id} className="bg-blue-900 border border-blue-700 rounded-lg px-3 py-2.5 flex flex-col gap-1">
                                  <div className="flex items-center justify-between">
                                    <span className="text-gray-100 font-semibold text-sm">{p.weight_grams}g</span>
                                    {expiryBadge(p.expiration_date)}
                                  </div>
                                  <div className="text-xs text-gray-500">
                                    Produced: {p.production_date}
                                  </div>
                                  <div className="text-xs text-gray-500">
                                    Expires: {p.expiration_date}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </td>
                    </tr>
                  )}
                </>
              );
            })}
          </tbody>
        </table>
        {stock.length === 0 && (
          <p className="text-center text-gray-500 py-10">No stock data available.</p>
        )}
      </div>
    </div>
  );
}
