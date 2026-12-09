import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "../config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const authNotice = document.getElementById("auth-notice");
const createShopForm = document.getElementById("create-shop-form");
const shopPanel = document.getElementById("shop-panel");
const errorEl = document.getElementById("seller-error");
const successEl = document.getElementById("seller-success");

const shopDisplayName = document.getElementById("shop-display-name");
const shopDisplayDesc = document.getElementById("shop-display-desc");
const planStatusInfo = document.getElementById("plan-status-info");
const shopLinkText = document.getElementById("shop-link-text");
const copyLinkBtn = document.getElementById("copy-link-btn");
const whatsappShareBtn = document.getElementById("whatsapp-share-btn");
const openShopBtn = document.getElementById("open-shop-btn");

const productsManager = document.getElementById("products-manager");
const addProductForm = document.getElementById("add-product-form");
const sellerProductsList = document.getElementById("seller-products-list");

let currentUser = null;
let currentShop = null;
let currentShopUrl = "";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_SIZE = 7 * 1024 * 1024; // 7 Mo

function slugify(text) {
  const base = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "boutique";
}

function buildShopUrl(slug) {
  const origin = window.location.origin;
  return `${origin}/market/boutique.html?shop=${encodeURIComponent(slug)}`;
}

function renderPlanStatus(shop) {
  if (!planStatusInfo) return;

  const planUpper = (shop.plan || "starter").toUpperCase();

  if (shop.plan === "starter" || !shop.plan_expires_at) {
    planStatusInfo.style.color = "var(--text-muted)";
    planStatusInfo.textContent = `Formule actuelle : ${planUpper}`;
    return;
  }

  const expiryDate = new Date(shop.plan_expires_at);
  const formatted = expiryDate.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  if (expiryDate.getTime() < Date.now()) {
    planStatusInfo.style.color = "var(--neon-red)";
    planStatusInfo.textContent = `Formule ${planUpper} expirée depuis le ${formatted}. Contactez l'admin pour renouveler.`;
  } else {
    planStatusInfo.style.color = "var(--electric-blue)";
    planStatusInfo.textContent = `Formule ${planUpper} active jusqu'au ${formatted}.`;
  }
}

async function uploadProductImage(file) {
  if (!file) return null;

  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error("Format d'image non autorisé (utilisez JPG, PNG ou WebP).");
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("L'image dépasse la limite de 7 Mo.");
  }

  const ext = file.name.split(".").pop().toLowerCase() || "jpg";
  const fileName = `${crypto.randomUUID()}.${ext}`;
  const filePath = `${currentUser.id}/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from("product-images")
    .upload(filePath, file, { contentType: file.type, upsert: false });

  if (uploadError) {
    throw new Error("Échec de l'envoi de l'image.");
  }

  const { data } = supabase.storage.from("product-images").getPublicUrl(filePath);
  return data?.publicUrl || null;
}

async function deleteProduct(productId) {
  errorEl.textContent = "";
  const { error } = await supabase
    .from("products")
    .delete()
    .eq("id", productId)
    .eq("owner_id", currentUser.id);

  if (error) {
    errorEl.textContent = "Impossible de supprimer ce produit.";
    return;
  }

  await loadSellerProducts();
}

async function loadSellerProducts() {
  if (!currentShop || !sellerProductsList) return;

  const { data: products, error } = await supabase
    .from("products")
    .select("*")
    .eq("shop_id", currentShop.id)
    .order("created_at", { ascending: false });

  sellerProductsList.textContent = "";

  if (error || !products || products.length === 0) {
    const emptyLi = document.createElement("li");
    emptyLi.style.color = "var(--text-muted)";
    emptyLi.style.fontSize = "0.88rem";
    emptyLi.textContent = "Aucun produit publié pour le moment.";
    sellerProductsList.appendChild(emptyLi);
    return;
  }

  for (const prod of products) {
    const li = document.createElement("li");
    li.style.cssText =
      "background: var(--bg-deep-black); border: 1px solid var(--border-subtle); border-radius: 10px; padding: 0.75rem 1rem; display: flex; justify-content: space-between; align-items: center; gap: 0.75rem;";

    const info = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = prod.title;

    const price = document.createElement("div");
    price.style.cssText = "color: var(--neon-red); font-size: 0.88rem; font-weight: 700;";
    price.textContent = `${Number(prod.price_fcfa).toLocaleString("fr-FR")} FCFA`;

    info.append(title, price);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-primary";
    delBtn.style.padding = "0.4rem 0.7rem";
    delBtn.style.fontSize = "0.8rem";
    delBtn.textContent = "Supprimer";
    delBtn.addEventListener("click", () => deleteProduct(prod.id));

    li.append(info, delBtn);
    sellerProductsList.appendChild(li);
  }
}

function enableProductsSection(shop) {
  currentShop = shop;
  if (productsManager) {
    productsManager.classList.remove("hidden");
  }
  loadSellerProducts();
}

function renderShop(shop) {
  currentShop = shop;
  createShopForm.classList.add("hidden");
  shopPanel.classList.remove("hidden");

  shopDisplayName.textContent = shop.name;
  shopDisplayDesc.textContent = shop.description || "Boutique sur DevSahim Market.";
  renderPlanStatus(shop);

  currentShopUrl = buildShopUrl(shop.slug);
  shopLinkText.textContent = currentShopUrl;
  openShopBtn.href = currentShopUrl;

  const message = encodeURIComponent(
    `Découvrez ma boutique "${shop.name}" sur DevSahim Market : ${currentShopUrl}`
  );
  whatsappShareBtn.href = `https://wa.me/?text=${message}`;

  enableProductsSection(shop);
}

async function init() {
  const { data: sessionData } = await supabase.auth.getSession();
  currentUser = sessionData?.session?.user || null;

  if (!currentUser) {
    authNotice.classList.remove("hidden");
    return;
  }

  const { data: shops, error } = await supabase
    .from("shops")
    .select("*")
    .eq("owner_id", currentUser.id)
    .limit(1);

  if (error) {
    errorEl.textContent = "Erreur lors de la vérification de votre boutique.";
    return;
  }

  if (shops && shops.length > 0) {
    renderShop(shops[0]);
  } else {
    createShopForm.classList.remove("hidden");
  }
}

copyLinkBtn.addEventListener("click", async () => {
  if (!currentShopUrl) return;
  try {
    await navigator.clipboard.writeText(currentShopUrl);
    successEl.textContent = "Lien de la boutique copié !";
  } catch {
    errorEl.textContent = "Impossible de copier automatiquement. Copiez le lien affiché.";
  }
});

createShopForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorEl.textContent = "";
  successEl.textContent = "";

  if (!currentUser) return;

  const name = document.getElementById("shop-name").value.trim();
  const whatsapp = document.getElementById("shop-whatsapp").value.trim();
  const description = document.getElementById("shop-desc").value.trim();

  const baseSlug = slugify(name);
  const suffix = Math.floor(100 + Math.random() * 900);
  const uniqueSlug = `${baseSlug}-${suffix}`;

  const { data, error } = await supabase
    .from("shops")
    .insert({
      owner_id: currentUser.id,
      name,
      slug: uniqueSlug,
      whatsapp_number: whatsapp,
      description,
      plan: "starter",
    })
    .select()
    .single();

  if (error) {
    errorEl.textContent = "Création impossible : vérifiez vos informations.";
    return;
  }

  successEl.textContent = "Votre boutique est créée et son lien est prêt !";
  renderShop(data);
});

if (addProductForm) {
  addProductForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorEl.textContent = "";
    successEl.textContent = "";

    if (!currentUser || !currentShop) return;

    const title = document.getElementById("prod-title").value.trim();
    const priceFcfa = Number(document.getElementById("prod-price").value);
    const description = document.getElementById("prod-desc").value.trim();
    const fileInput = document.getElementById("prod-image");
    const file = fileInput.files?.[0] || null;

    if (!title || !Number.isFinite(priceFcfa) || priceFcfa <= 0) {
      errorEl.textContent = "Veuillez saisir un nom et un prix valide en FCFA.";
      return;
    }

    try {
      const imageUrl = await uploadProductImage(file);

      const { error } = await supabase.from("products").insert({
        shop_id: currentShop.id,
        owner_id: currentUser.id,
        title,
        price_fcfa: Math.round(priceFcfa),
        description: description || null,
        image_url: imageUrl,
        is_available: true,
      });

      if (error) {
        errorEl.textContent = "Erreur lors de l'ajout du produit.";
        return;
      }

      addProductForm.reset();
      successEl.textContent = "Produit ajouté et visible sur le lien de votre boutique !";
      await loadSellerProducts();
    } catch (err) {
      errorEl.textContent = err.message || "Erreur lors de l'upload.";
    }
  });
}

init();