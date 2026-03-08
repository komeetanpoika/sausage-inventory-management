import { useEffect, useState } from "react";
import { api, StockLevel } from "../api/client";

export default function InventoryValuePage() {
  const [stock, setStock] = useState<StockLevel[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api.inventory.stock().then(setStock).catch(() => setError("Failed to load stock"));
  }, []);

  const rows = stock.map(({ sausage, quantity }) => ({
    sausage,
    quantity,
    value: quantity * sausage.price_per_unit,
  })).sort((a, b) => b.value - a.value);

  const { total, totalQty, inStock } = rows.reduce(
    (acc, r) => ({
      total: acc.total + r.value,
      totalQty: acc.totalQty + r.quantity,
      inStock: acc.inStock + (r.quantity > 0 ? 1 : 0),
    }),
    { total: 0, totalQty: 0, inStock: 0 }
  );

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-100 mb-6">Inventory Value</h1>

      {error && <p className="text-red-400 font-medium mb-4">{error}</p>}

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-blue-900 border border-blue-800 rounded-xl p-5">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Total Value</p>
          <p className="text-3xl font-bold text-green-400">€{total.toFixed(2)}</p>
        </div>
        <div className="bg-blue-900 border border-blue-800 rounded-xl p-5">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Total Stock</p>
          <p className="text-3xl font-bold text-gray-100">{totalQty.toFixed(1)} <span className="text-base text-gray-400">kg</span></p>
        </div>
        <div className="bg-blue-900 border border-blue-800 rounded-xl p-5">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">Products in Stock</p>
          <p className="text-3xl font-bold text-gray-100">{inStock} <span className="text-base text-gray-400">/ {rows.length}</span></p>
        </div>
      </div>

      {/* Table */}
      <div className="bg-blue-900 rounded-xl shadow-sm border border-blue-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-blue-950 border-b border-blue-800">
            <tr>
              <th className="text-left px-6 py-3 font-semibold text-gray-400">Sausage</th>
              <th className="text-right px-6 py-3 font-semibold text-gray-400">Quantity</th>
              <th className="text-right px-6 py-3 font-semibold text-gray-400">Price / Unit</th>
              <th className="text-right px-6 py-3 font-semibold text-gray-400">Value</th>
              <th className="text-right px-6 py-3 font-semibold text-gray-400">Share</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-blue-800">
            {rows.map(({ sausage, quantity, value }) => (
              <tr key={sausage.id} className="hover:bg-blue-800 transition-colors">
                <td className="px-6 py-4 font-medium text-gray-100">{sausage.name}</td>
                <td className={`px-6 py-4 text-right font-semibold ${quantity <= 0 ? "text-red-400" : "text-gray-300"}`}>
                  {quantity.toFixed(1)} {sausage.unit}
                </td>
                <td className="px-6 py-4 text-right text-gray-400">€{sausage.price_per_unit.toFixed(2)}</td>
                <td className="px-6 py-4 text-right font-semibold text-green-400">€{value.toFixed(2)}</td>
                <td className="px-6 py-4 text-right">
                  {(() => {
                    const sharePercent = total > 0 ? (value / total) * 100 : 0;
                    return (
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-20 bg-blue-950 rounded-full h-1.5">
                          <div className="bg-green-500 h-1.5 rounded-full" style={{ width: `${sharePercent}%` }} />
                        </div>
                        <span className="text-gray-400 text-xs w-10 text-right">{sharePercent.toFixed(1)}%</span>
                      </div>
                    );
                  })()}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-blue-950 border-t border-blue-800">
            <tr>
              <td className="px-6 py-4 font-bold text-gray-100">Total</td>
              <td className="px-6 py-4 text-right font-semibold text-gray-300">{totalQty.toFixed(1)} kg</td>
              <td className="px-6 py-4" />
              <td className="px-6 py-4 text-right font-bold text-green-400 text-base">€{total.toFixed(2)}</td>
              <td className="px-6 py-4" />
            </tr>
          </tfoot>
        </table>
        {rows.length === 0 && (
          <p className="text-center text-gray-500 py-10">No stock data available.</p>
        )}
      </div>
    </div>
  );
}
