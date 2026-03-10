export interface Sausage {
  id: number;
  name: string;
  description?: string;
  price_per_unit: number;
  category?: string;
}

export interface SausagePiece {
  id: number;
  sausage_id: number;
  production_date: string;
  expiration_date: string;
  status: "in_stock" | "sold";
  created_at: string;
  sold_at?: string;
  sausage: Sausage;
}

export interface StockLevel {
  sausage: Sausage;
  quantity: number;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  sausages: {
    list: () => request<Sausage[]>("/sausages/"),
    create: (data: Omit<Sausage, "id">) =>
      request<Sausage>("/sausages/", { method: "POST", body: JSON.stringify(data) }),
    delete: (id: number) =>
      request<void>(`/sausages/${id}`, { method: "DELETE" }),
  },
  pieces: {
    list: (params?: { sausage_id?: number; status?: string }) => {
      const qs = new URLSearchParams();
      if (params?.sausage_id) qs.set("sausage_id", String(params.sausage_id));
      if (params?.status) qs.set("status", params.status);
      const q = qs.toString();
      return request<SausagePiece[]>(`/pieces/${q ? `?${q}` : ""}`);
    },
    add: (data: { sausage_id: number; production_date: string; expiration_date: string; quantity: number }) =>
      request<SausagePiece[]>("/pieces/", { method: "POST", body: JSON.stringify(data) }),
    sell: (sausage_id: number, quantity: number) =>
      request<SausagePiece[]>("/pieces/sell", { method: "POST", body: JSON.stringify({ sausage_id, quantity }) }),
    delete: (id: number) =>
      request<void>(`/pieces/${id}`, { method: "DELETE" }),
  },
  inventory: {
    stock: () => request<StockLevel[]>("/inventory/stock"),
  },
};
