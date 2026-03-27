export interface Sausage {
  id: number;
  name: string;
  description?: string;
  sales_price: number;
  ordering_price: number;
  category?: string;
  image_url?: string;
  ean?: string;
}

export interface ParsedSaleRow {
  raw_name: string;
  ean?: string;
  sales_euros: number;
  quantity: number;
  unit: "kg" | "pcs";
  weight_per_piece_grams: number;
  matched_sausage_id: number | null;
  matched_sausage_name: string | null;
}

export interface ImportSaleRow {
  sausage_id: number;
  sales_euros: number;
  quantity: number;
  unit: "kg" | "pcs";
  weight_per_piece_grams: number;
}

export interface SausagePiece {
  id: number;
  sausage_id: number;
  production_date: string;
  expiration_date: string;
  delivery_date?: string;
  weight_grams: number;
  status: "in_stock" | "sold" | "discarded" | "pending";
  created_at: string;
  sold_at?: string;
  sausage: Sausage;
}

export interface StockLevel {
  sausage: Sausage;
  weight_grams: number;
  near_expiry_grams: number;
  expired_grams: number;
}

export interface ParsedItem {
  raw_name: string;
  matched_sausage_id: number | null;
  matched_sausage_name: string | null;
  weight_grams: number;
  quantity: number;
  production_date: string;
  expiration_date: string;
}

export interface ImportItem {
  sausage_id: number;
  weight_grams: number;
  quantity: number;
  production_date: string;
  expiration_date: string;
}

export const NEAR_EXPIRY_DAYS = 3;
export const DISCOUNT_PCT = 30;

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
    uploadImage: (id: number, file: File) => {
      const body = new FormData();
      body.append("file", file);
      return request<Sausage>(`/sausages/${id}/image`, { method: "POST", body, headers: {} });
    },
  },
  pieces: {
    list: (params?: { sausage_id?: number; status?: string }) => {
      const qs = new URLSearchParams();
      if (params?.sausage_id) qs.set("sausage_id", String(params.sausage_id));
      if (params?.status) qs.set("status", params.status);
      const q = qs.toString();
      return request<SausagePiece[]>(`/pieces/${q ? `?${q}` : ""}`);
    },
    add: (data: { sausage_id: number; production_date: string; expiration_date: string; delivery_date?: string; weight_grams: number; quantity: number }) =>
      request<SausagePiece[]>("/pieces/", { method: "POST", body: JSON.stringify(data) }),
    sell: (sausage_id: number, weight_grams: number) =>
      request<SausagePiece[]>("/pieces/sell", { method: "POST", body: JSON.stringify({ sausage_id, weight_grams }) }),
    delete: (id: number) =>
      request<void>(`/pieces/${id}`, { method: "DELETE" }),
    discardExpired: () =>
      request<{ discarded: number }>("/pieces/discard-expired", { method: "POST" }),
  },
  inventory: {
    stock: () => request<StockLevel[]>("/inventory/stock"),
  },
  salesImport: {
    parse: (file: File) => {
      const body = new FormData();
      body.append("file", file);
      return request<ParsedSaleRow[]>("/sales-import/parse", { method: "POST", body, headers: {} });
    },
    import: (rows: ImportSaleRow[]) =>
      request<{ sold_pieces: number }>("/sales-import/import", { method: "POST", body: JSON.stringify({ rows }) }),
  },
  shipping: {
    parse: (file: File) => {
      const body = new FormData();
      body.append("file", file);
      return request<{ items: ParsedItem[]; raw_text: string }>("/shipping/parse", { method: "POST", body, headers: {} });
    },
    import: (items: ImportItem[]) =>
      request<{ created: number }>("/shipping/import", { method: "POST", body: JSON.stringify({ items }) }),
  },
};
