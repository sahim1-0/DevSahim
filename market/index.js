import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "../config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const featuredGrid = document.getElementById("featured-shops-grid");
const allShopsGrid = document.getElementById("all-shops-grid");

function isPlanExpired(shop) {
  if (shop.plan === "starter" || !shop.plan_expires_at) return false;
  return new Date(shop.plan_expires_at).getTime() < Date.now();
}

function createShopCard(shop, isFeaturedSection) {
  const card = document.createElement("article");
  card.className = isFeaturedSection ? "shop-card featured-card" : "shop-card";

  const topRow = document.createElement("div");
  topRow.className = "shop-card-top";

  const planBadge = document.createElement("span");
  planBadge.className = "plan-tag";
  const effectivePlan = isPlanExpired(shop) ? "STARTER" : (shop.plan || "starter").toUpperCase();
  planBadge.textContent = `Plan ${effectivePlan}`;
  topRow.appendChild(planBadge);

  if (shop.is_featured) {
    const featBadge = document.createElement("span");
    featBadge.className = "featured-tag";
    featBadge.textContent = "En vedette";
    topRow.appendChild(featBadge);
  }

  const titleEl = document.createElement("h3");
  titleEl.textContent = shop.name;

  const descEl = document.createElement("p");
  descEl.textContent = shop.description || "Boutique active sur DevSahim Market.";

  const visitLink = document.createElement("a");
  visitLink.className = "visit-link";
  visitLink.href = `boutique.html?shop=${encodeURIComponent(shop.slug)}`;
  visitLink.textContent = "Visiter la boutique →";

  card.append(topRow, titleEl, descEl, visitLink);
  return card;
}

function renderEmpty(container, message) {
  container.textContent = "";
  const p = document.createElement("p");
  p.className = "empty-state";
  p.textContent = message;
  container.appendChild(p);
}

async function loadMarketShops() {
  const { data, error } = await supabase
    .from("shops")
    .select("id, name, slug, description, plan, plan_expires_at, is_featured, created_at")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error || !Array.isArray(data)) {
    renderEmpty(featuredGrid, "Impossible de charger les boutiques pour le moment.");
    renderEmpty(allShopsGrid, "Vérifiez votre connexion Supabase.");
    return;
  }

  const featuredShops = data.filter((s) => Boolean(s.is_featured));

  featuredGrid.textContent = "";
  if (featuredShops.length === 0) {
    renderEmpty(featuredGrid, "Aucune boutique mise en avant pour l'instant.");
  } else {
    for (const shop of featuredShops) {
      featuredGrid.appendChild(createShopCard(shop, true));
    }
  }

  allShopsGrid.textContent = "";
  if (data.length === 0) {
    renderEmpty(allShopsGrid, "Aucune boutique disponible pour le moment. Soyez le premier vendeur !");
  } else {
    for (const shop of data) {
      allShopsGrid.appendChild(createShopCard(shop, false));
    }
  }
}

loadMarketShops();