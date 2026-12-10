
const PRICES = {
  "Food & Beverage": 2000,
  "Football Matchday": 3000,
  "Minisoccer": 3000,
  "Esports": 4000,
  "School Poster": 5000
};

function json(data, status = 200, origin = "*") {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const allowed = env.ALLOWED_ORIGIN;

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": allowed,
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type"
        }
      });
    }

    if (origin !== allowed) {
      return json({ success: false, message: "Origin tidak diizinkan." }, 403, allowed);
    }

    const url = new URL(request.url);

    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({ success: true, message: "EXPLORE API aktif." }, 200, allowed);
    }

    if (url.pathname !== "/api/orders" || request.method !== "POST") {
      return json({ success: false, message: "Endpoint tidak ditemukan." }, 404, allowed);
    }

    try {
      const body = await request.json();

      const nama = String(body.nama || "").trim();
      const email = String(body.email || "").trim();
      const kategori = String(body.kategori || "");
      const ukuran = String(body.ukuran || "");
      const detail = String(body.detail || "").trim();
      const metode = String(body.metode_pembayaran || "");

      if (!nama || !email || !ukuran || !detail) {
        return json({ success: false, message: "Lengkapi data pesanan." }, 400, allowed);
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return json({ success: false, message: "Email tidak valid." }, 400, allowed);
      }

      if (!(kategori in PRICES)) {
        return json({ success: false, message: "Kategori tidak valid." }, 400, allowed);
      }

      if (!["DANA", "GoPay", "ShopeePay"].includes(metode)) {
        return json({ success: false, message: "Metode pembayaran tidak valid." }, 400, allowed);
      }

      const result = await fetch(`${env.SUPABASE_URL}/rest/v1/orders`, {
        method: "POST",
        headers: {
          "apikey": env.SUPABASE_SERVICE_ROLE_KEY,
          "Authorization": `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          "Content-Type": "application/json",
          "Prefer": "return=representation"
        },
        body: JSON.stringify({
          customer_name: nama,
          customer_email: email,
          category: kategori,
          price: PRICES[kategori],
          size: ukuran,
          detail,
          payment_method: metode
        })
      });

      if (!result.ok) {
        return json({ success: false, message: "Pesanan gagal disimpan." }, 500, allowed);
      }

      const saved = await result.json();

      return json({
        success: true,
        message: "Pesanan berhasil dicatat.",
        order: {
          id: saved[0].id,
          token: saved[0].order_token,
          status: saved[0].status
        }
      }, 201, allowed);

    } catch (error) {
      return json({ success: false, message: "Terjadi kesalahan server." }, 500, allowed);
    }
  }
};
