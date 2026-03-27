import { useState } from "react";
import { Routes, Route, Link, useLocation } from "react-router-dom";
import SausagesPage from "./pages/SausagesPage";
import InventoryPage from "./pages/InventoryPage";
import StockPage from "./pages/StockPage";
import ChartsPage from "./pages/ChartsPage";
import SellPage from "./pages/SellPage";
import ShippingPage from "./pages/ShippingPage";
import SalesImportPage from "./pages/SalesImportPage";

function NavLink({ to, children, onClick }: { to: string; children: React.ReactNode; onClick?: () => void }) {
  const { pathname } = useLocation();
  const active = pathname === to;
  return (
    <Link
      to={to}
      onClick={onClick}
      className={`block px-4 py-2 rounded-md text-sm font-medium transition-colors border ${
        active
          ? "bg-rose-700 text-white border-rose-500"
          : "text-gray-200 border-gray-600 hover:bg-gray-600 hover:text-white hover:border-gray-500"
      }`}
    >
      {children}
    </Link>
  );
}

export default function App() {
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-blue-950">
      <nav className="bg-blue-950 shadow-md border-b border-blue-800">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between relative">
          <span className="text-white font-bold text-lg tracking-tight">🌭 Sausage Inventory</span>
          <div className="relative">
            <button
              onClick={() => setOpen(o => !o)}
              className="text-white p-2 rounded-md transition-colors bg-[#7B3F00] hover:bg-[#5C2E00]"
              aria-label="Toggle menu"
            >
              {open ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </nav>

      {/* Sidebar overlay */}
      {open && (
        <div className="fixed inset-0 z-40 flex justify-end" onClick={() => setOpen(false)}>
          <div className="bg-blue-900 h-full w-56 shadow-2xl flex flex-col gap-2 p-4" onClick={e => e.stopPropagation()}>
            <p className="text-gray-400 text-xs uppercase tracking-widest mb-2 px-1">Navigation</p>
            <NavLink to="/sell" onClick={() => setOpen(false)}>Sell</NavLink>
            <NavLink to="/" onClick={() => setOpen(false)}>Stock</NavLink>
            <NavLink to="/sausages" onClick={() => setOpen(false)}>Sausages</NavLink>
            <NavLink to="/inventory" onClick={() => setOpen(false)}>Inventory</NavLink>
            <NavLink to="/charts" onClick={() => setOpen(false)}>Sales Charts</NavLink>
            <NavLink to="/shipping" onClick={() => setOpen(false)}>Shipping Import</NavLink>
            <NavLink to="/sales-import" onClick={() => setOpen(false)}>Sales Import</NavLink>
          </div>
        </div>
      )}

      <main className="max-w-5xl mx-auto px-4 py-8">
        <Routes>
          <Route path="/sell" element={<SellPage />} />
          <Route path="/" element={<StockPage />} />
          <Route path="/sausages" element={<SausagesPage />} />
          <Route path="/inventory" element={<InventoryPage />} />
          <Route path="/charts" element={<ChartsPage />} />
          <Route path="/shipping" element={<ShippingPage />} />
          <Route path="/sales-import" element={<SalesImportPage />} />
        </Routes>
      </main>
    </div>
  );
}
