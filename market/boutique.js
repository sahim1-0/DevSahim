import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "../config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const shopTitle = document.getElementById("shop-title");
const shopDesc = document.getElementById("shop-desc");
const shopBadgeArea = document.getElementById("shop-badge-area");
const productsGrid = document.getElementById("products-grid");

function cleanPhone(phone) {
  return (phone || "").replace(/[^0-9]/g, "");
}

function formatFcfa(amount) {
  return `${Number(amount).toLocaleString("fr-FR")} FCFA`;
}

async function loadShop() {
  const params = new URLSearchParams(window.location.search);
  const slug = params.get("shop");

  if (!slug) {
    shopTitle.textContent = "Boutique introuvable";
    shopDesc.textContent = "Aucun identifiant de boutique n'a été fourni dans le lien.";
    return;
  }

  const { data: shop, error } = await supabase
    .from("shops")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .single();

  if (error || !shop) {
    shopTitle.textContent = "Boutique introuvable";
    shopDesc.textContent = "Cette boutique n'existe pas ou n'est plus active.";
    return;
  }

  document.title = `${shop.name} — DevSahim Market`;
  shopTitle.textContent = shop.name;
  shopDesc.textContent = shop.description || "Bienvenue dans cette boutique.";

  if (shop.is_featured || shop.plan === "vip" || shop.plan === "pro") {
    const badge = document.createElement("span");
    badge.className = "module-status active";
    badge.textContent = shop.plan === "vip" ? "Boutique VIP" : shop.plan === "pro" ? "Boutique Pro" : "En vedette";
    shopBadgeArea.appendChild(badge);
  }

  const { data: products, error: prodError } = await supabase
    .from("products")
    .select("*")
    .eq("shop_id", shop.id)
    .eq("is_available", true)
    .order("created_at", { ascending: false });

  productsGrid.textContent = "";

  if (prodError || !products || products.length === 0) {
    const emptyMsg = document.createElement("p");
    emptyMsg.style.color = "var(--text-muted)";
    emptyMsg.textContent = "Aucun produit disponible pour le moment.";
    productsGrid.appendChild(emptyMsg);
    return;
  }

  const phoneDigits = cleanPhone(shop.whatsapp_number);

  for (const prod of products) {
    const card = document.createElement("article");
    card.className = "product-card";

    if (prod.image_url) {
  const img = document.createElement("img");
  img.src = prod.image_url;
  img.alt = prod.title;
  img.loading = "lazy";
  img.style.cssText =
    "width: 100%; height: 150px; object-fit: cover; border-radius: 10px; border: 1px solid var(--border-subtle);";
  card.prepend(img);
}

    const titleEl = document.createElement("h3");
    titleEl.textContent = prod.title;

    const descEl = document.createElement("p");
    descEl.style.color = "var(--text-muted)";
    descEl.style.fontSize = "0.88rem";
    descEl.textContent = prod.description || "";

    const priceEl = document.createElement("div");
    priceEl.className = "product-price";
    priceEl.textContent = formatFcfa(prod.price_fcfa);

    const orderLink = document.createElement("a");
    orderLink.className = "order-btn";
    orderLink.target = "_blank";
    orderLink.rel = "noopener noreferrer";
    orderLink.textContent = "Commander sur WhatsApp";

    const msg = encodeURIComponent(
      `Bonjour ${shop.name}, je souhaite commander "${prod.title}" (${formatFcfa(prod.price_fcfa)}) vu sur DevSahim Market.`
    );
    orderLink.href = phoneDigits ? `https://wa.me/${phoneDigits}?text=${msg}` : "#";

    card.append(titleEl, descEl, priceEl, orderLink);
    productsGrid.appendChild(card);
  }
}

loadShop();
const DEFAULT_COMMISSION_RATE = 8.0; // Entre 7.00 et 9.00 %
const PROMO_RATE_ENABLED = false;    // Passe à true pour appliquer 7.00 %

const orderSection = document.getElementById("order-section");
const orderSelectedProduct = document.getElementById("order-selected-product");
const orderForm = document.getElementById("order-form");
const orderQtyInput = document.getElementById("order-qty");
const orderSummary = document.getElementById("order-summary");
const cancelOrderBtn = document.getElementById("cancel-order-btn");
const orderFeedback = document.getElementById("order-feedback");

let activeShop = null;
let selectedProduct = null;

function computeOrderAmounts(unitPriceFcfa, quantity) {
  const rate = PROMO_RATE_ENABLED ? 7.0 : DEFAULT_COMMISSION_RATE;
  const totalAmount = Math.round(Number(unitPriceFcfa) * Number(quantity));
  const commissionAmount = Math.round((totalAmount * rate) / 100);
  return { rate, totalAmount, commissionAmount };
}

function updateOrderPreview() {
  if (!selectedProduct || !orderSummary) return;
  const qty = Math.max(1, Number.parseInt(orderQtyInput.value, 10) || 1);
  const { totalAmount } = computeOrderAmounts(selectedProduct.price_fcfa, qty);
  orderSummary.textContent = `Total estimé : ${formatFcfa(totalAmount)} pour ${qty} article(s).`;
}

function openOrderForm(shop, product) {
  activeShop = shop;
  selectedProduct = product;
  if (!orderSection) return;

  orderFeedback.textContent = "";
  orderSelectedProduct.textContent = `Article sélectionné : ${product.title} (${formatFcfa(product.price_fcfa)})`;
  orderQtyInput.value = "1";
  updateOrderPreview();
  orderSection.classList.remove("hidden");
  orderSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

if (orderQtyInput) {
  orderQtyInput.addEventListener("input", updateOrderPreview);
}

if (cancelOrderBtn) {
  cancelOrderBtn.addEventListener("click", () => {
    selectedProduct = null;
    orderSection.classList.add("hidden");
    orderFeedback.textContent = "";
  });
}

// Dans la boucle de création de chaque carte produit, remplace le lien direct par un bouton qui ouvre le formulaire :
// const orderBtn = document.createElement("button");
// orderBtn.type = "button";
// orderBtn.className = "order-btn";
// orderBtn.style.border = "none";
// orderBtn.style.cursor = "pointer";
// orderBtn.textContent = "Commander";
// orderBtn.addEventListener("click", () => openOrderForm(shop, prod));

if (orderForm) {
  orderForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!activeShop || !selectedProduct) return;

    orderFeedback.style.color = "var(--text-muted)";
    orderFeedback.textContent = "Enregistrement de la commande...";

    const buyerName = document.getElementById("buyer-name").value.trim();
    const buyerPhone = document.getElementById("buyer-phone").value.trim();
    const quantity = Math.max(1, Number.parseInt(orderQtyInput.value, 10) || 1);

    const { rate, totalAmount, commissionAmount } = computeOrderAmounts(
      selectedProduct.price_fcfa,
      quantity
    );

    const { error } = await supabase.from("orders").insert({
      shop_id: activeShop.id,
      product_id: selectedProduct.id,
      buyer_name: buyerName,
      buyer_phone: buyerPhone,
      quantity,
      unit_price_fcfa: Number(selectedProduct.price_fcfa),
      total_amount_fcfa: totalAmount,
      commission_rate: rate,
      commission_amount_fcfa: commissionAmount,
      is_promo_rate: PROMO_RATE_ENABLED,
      status: "pending",
    });

    if (error) {
      orderFeedback.style.color = "var(--neon-red)";
      orderFeedback.textContent = "Impossible d'enregistrer la commande pour le moment.";
      return;
    }

    orderFeedback.style.color = "var(--electric-blue)";
    orderFeedback.textContent = "Commande enregistrée ! Ouverture de WhatsApp...";

    const phoneDigits = cleanPhone(activeShop.whatsapp_number);
    const waText = encodeURIComponent(
      `Bonjour ${activeShop.name}, je souhaite commander ${quantity} x "${selectedProduct.title}" ` +
        `(Total : ${formatFcfa(totalAmount)}) via DevSahim Market.\n` +
        `Client : ${buyerName} (${buyerPhone})`
    );

    if (phoneDigits) {
      window.open(`https://wa.me/${phoneDigits}?text=${waText}`, "_blank", "noopener,noreferrer");
    }

    orderForm.reset();
    orderQtyInput.value = "1";
    updateOrderPreview();
  });
}