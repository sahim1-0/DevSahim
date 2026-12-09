import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

// Éléments DOM
const loginSection = document.getElementById("login-section");
const dashboardSection = document.getElementById("dashboard-section");
const loginForm = document.getElementById("login-form");
const loginError = document.getElementById("login-error");
const logoutBtn = document.getElementById("logout-btn");
const markAllBtn = document.getElementById("mark-all-btn");
const notifList = document.getElementById("notif-list");
const notifCounter = document.getElementById("notif-counter");
const liveBanner = document.getElementById("live-banner");
const shopsList = document.getElementById("shops-list");
const refreshShopsBtn = document.getElementById("refresh-shops-btn");

let realtimeChannel = null;
let notifications = [];
let shops = [];

function updateCounter() {
  const unreadCount = notifications.filter((n) => !n.is_read).length;
  notifCounter.textContent = `${unreadCount} non lue(s)`;
  notifCounter.classList.remove("hidden");
}

function showLiveBanner(text) {
  liveBanner.textContent = `Nouvelle alerte : ${text}`;
  liveBanner.classList.add("visible");
}

function toDateInputValue(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isShopPlanExpired(shop) {
  if (shop.plan === "starter" || !shop.plan_expires_at) return false;
  return new Date(shop.plan_expires_at).getTime() < Date.now();
}

function formatExpiryFrench(isoString) {
  if (!isoString) return "Aucune expiration";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return "Date invalide";
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

async function markAsRead(id) {
  const { error } = await supabase
    .from("admin_notifications")
    .update({ is_read: true })
    .eq("id", id);

  if (!error) {
    notifications = notifications.map((n) =>
      n.id === id ? { ...n, is_read: true } : n
    );
    renderNotifications();
  }
}

async function markAllAsRead() {
  const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
  if (unreadIds.length === 0) return;

  const { error } = await supabase
    .from("admin_notifications")
    .update({ is_read: true })
    .in("id", unreadIds);

  if (!error) {
    notifications = notifications.map((n) => ({ ...n, is_read: true }));
    renderNotifications();
  }
}

function renderNotifications() {
  notifList.textContent = "";
  updateCounter();

  if (notifications.length === 0) {
    const emptyLi = document.createElement("li");
    emptyLi.className = "notif-msg";
    emptyLi.textContent = "Aucune notification pour le moment.";
    notifList.appendChild(emptyLi);
    return;
  }

  for (const item of notifications) {
    const li = document.createElement("li");
    li.className = item.is_read ? "notif-item" : "notif-item unread";

    const contentDiv = document.createElement("div");

    const titleEl = document.createElement("div");
    titleEl.className = "notif-title";
    titleEl.textContent = item.title;

    const msgEl = document.createElement("div");
    msgEl.className = "notif-msg";
    msgEl.textContent = item.message;

    const dateEl = document.createElement("div");
    dateEl.className = "notif-date";
    dateEl.textContent = new Date(item.created_at).toLocaleString("fr-FR");

    contentDiv.append(titleEl, msgEl, dateEl);
    li.appendChild(contentDiv);

    if (!item.is_read) {
      const readBtn = document.createElement("button");
      readBtn.type = "button";
      readBtn.className = "btn btn-read";
      readBtn.textContent = "Marquer lu";
      readBtn.addEventListener("click", () => markAsRead(item.id));
      li.appendChild(readBtn);
    }

    notifList.appendChild(li);
  }
}

async function loadNotifications() {
  const { data, error } = await supabase
    .from("admin_notifications")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);

  if (!error && Array.isArray(data)) {
    notifications = data;
    renderNotifications();
  }
}

async function updateShopPlan(shopId, newPlan) {
  const existing = shops.find((s) => s.id === shopId);
  let nextExpiresAt = existing?.plan_expires_at || null;

  if (newPlan === "starter") {
    nextExpiresAt = null;
  } else if (!nextExpiresAt) {
    const thirtyDaysLater = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    nextExpiresAt = thirtyDaysLater.toISOString();
  }

  const { error } = await supabase
    .from("shops")
    .update({ plan: newPlan, plan_expires_at: nextExpiresAt })
    .eq("id", shopId);

  if (error) {
    showLiveBanner("Erreur lors de la mise à jour du plan.");
    return;
  }

  shops = shops.map((s) =>
    s.id === shopId ? { ...s, plan: newPlan, plan_expires_at: nextExpiresAt } : s
  );
  renderShops();
  showLiveBanner(`Plan mis à jour (${newPlan.toUpperCase()}).`);
}

async function updateShopExpiry(shopId, dateStr) {
  const isoDate = dateStr ? `${dateStr}T23:59:59.999Z` : null;

  const { error } = await supabase
    .from("shops")
    .update({ plan_expires_at: isoDate })
    .eq("id", shopId);

  if (error) {
    showLiveBanner("Erreur lors de la mise à jour de la date d'expiration.");
    return;
  }

  shops = shops.map((s) =>
    s.id === shopId ? { ...s, plan_expires_at: isoDate } : s
  );
  renderShops();
  showLiveBanner(
    isoDate
      ? `Expiration définie au ${formatExpiryFrench(isoDate)}.`
      : "Date d'expiration supprimée."
  );
}

async function toggleShopFeatured(shop) {
  const nextFeatured = !shop.is_featured;

  const { error } = await supabase
    .from("shops")
    .update({ is_featured: nextFeatured })
    .eq("id", shop.id);

  if (error) {
    showLiveBanner("Erreur lors de la mise à jour de la mise en avant.");
    return;
  }

  shops = shops.map((s) =>
    s.id === shop.id ? { ...s, is_featured: nextFeatured } : s
  );
  renderShops();
  showLiveBanner(
    nextFeatured
      ? `"${shop.name}" est maintenant mise en avant.`
      : `"${shop.name}" n'est plus mise en avant.`
  );
}

function renderShops() {
  if (!shopsList) return;
  shopsList.textContent = "";

  if (shops.length === 0) {
    const emptyLi = document.createElement("li");
    emptyLi.className = "notif-msg";
    emptyLi.textContent = "Aucune boutique enregistrée pour le moment.";
    shopsList.appendChild(emptyLi);
    return;
  }

  for (const shop of shops) {
    const li = document.createElement("li");
    li.className = shop.is_featured ? "shop-admin-item featured" : "shop-admin-item";

    const info = document.createElement("div");

    const title = document.createElement("div");
    title.className = "notif-title";
    title.textContent = `${shop.name} (${shop.slug})`;

    const expired = isShopPlanExpired(shop);
    const expiryLabel =
      shop.plan === "starter"
        ? "Plan gratuit"
        : expired
        ? `EXPIRÉ le ${formatExpiryFrench(shop.plan_expires_at)}`
        : `Expire le ${formatExpiryFrench(shop.plan_expires_at)}`;

    const meta = document.createElement("div");
    meta.className = "notif-msg";
    meta.textContent = `Plan : ${shop.plan.toUpperCase()} · ${expiryLabel} · WhatsApp : ${shop.whatsapp_number}`;

    info.append(title, meta);

    const controls = document.createElement("div");
    controls.className = "shop-controls";

    const select = document.createElement("select");
    select.className = "plan-select";
    select.setAttribute("aria-label", `Plan pour ${shop.name}`);

    for (const planValue of ["starter", "pro", "vip"]) {
      const option = document.createElement("option");
      option.value = planValue;
      option.textContent = planValue.toUpperCase();
      if (shop.plan === planValue) {
        option.selected = true;
      }
      select.appendChild(option);
    }

    select.addEventListener("change", (e) => {
      updateShopPlan(shop.id, e.target.value);
    });

    const dateInput = document.createElement("input");
    dateInput.type = "date";
    dateInput.className = "expiry-input";
    dateInput.value = toDateInputValue(shop.plan_expires_at);
    dateInput.setAttribute("aria-label", `Date d'expiration pour ${shop.name}`);

    const saveDateBtn = document.createElement("button");
    saveDateBtn.type = "button";
    saveDateBtn.className = "btn-save-date";
    saveDateBtn.textContent = "OK date";
    saveDateBtn.addEventListener("click", () => {
      updateShopExpiry(shop.id, dateInput.value);
    });

    const featBtn = document.createElement("button");
    featBtn.type = "button";
    featBtn.className = shop.is_featured ? "btn btn-featured-on" : "btn btn-featured-off";
    featBtn.textContent = shop.is_featured ? "En vedette : Oui" : "Mettre en avant";
    featBtn.addEventListener("click", () => toggleShopFeatured(shop));

    controls.append(select, dateInput, saveDateBtn, featBtn);
    li.append(info, controls);
    shopsList.appendChild(li);
  }
}

async function loadShops() {
  const { data, error } = await supabase
    .from("shops")
    .select("id, name, slug, whatsapp_number, plan, plan_expires_at, is_featured, is_active, created_at")
    .order("created_at", { ascending: false });

  if (!error && Array.isArray(data)) {
    shops = data;
    renderShops();
  }
}

function subscribeRealtime() {
  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
  }

  realtimeChannel = supabase
    .channel("admin-notifications-live")
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "admin_notifications",
      },
      (payload) => {
        const newNotif = payload.new;
        notifications = [newNotif, ...notifications];
        renderNotifications();
        showLiveBanner(newNotif.message);
      }
    )
    .subscribe();
}

async function checkAdminAccess(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .single();

  if (error || !data || data.role !== "admin") {
    await supabase.auth.signOut();
    loginError.textContent = "Accès refusé : ce compte n'a pas le rôle administrateur.";
    return false;
  }
  return true;
}

async function openDashboard() {
  loginSection.classList.add("hidden");
  dashboardSection.classList.remove("hidden");
  logoutBtn.classList.remove("hidden");
  loginError.textContent = "";

  await loadNotifications();
  await loadShops();
  subscribeRealtime();
}

function closeDashboard() {
  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }
  dashboardSection.classList.add("hidden");
  logoutBtn.classList.add("hidden");
  notifCounter.classList.add("hidden");
  loginSection.classList.remove("hidden");
}

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  loginError.textContent = "";

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    loginError.textContent = "Identifiants invalides.";
    return;
  }

  const isAdmin = await checkAdminAccess(data.user.id);
  if (isAdmin) {
    await openDashboard();
  }
});

logoutBtn.addEventListener("click", async () => {
  await supabase.auth.signOut();
  closeDashboard();
});

markAllBtn.addEventListener("click", markAllAsRead);
if (refreshShopsBtn) {
  refreshShopsBtn.addEventListener("click", loadShops);
}

// Vérifier si une session admin est déjà active au chargement
const { data: sessionData } = await supabase.auth.getSession();
if (sessionData?.session?.user) {
  const isAdmin = await checkAdminAccess(sessionData.session.user.id);
  if (isAdmin) {
    await openDashboard();
  }
}
const adminForgotBtn = document.getElementById("admin-forgot-btn");
const adminResetMsg = document.getElementById("admin-reset-msg");

if (adminForgotBtn) {
  adminForgotBtn.addEventListener("click", async () => {
    if (adminResetMsg) adminResetMsg.textContent = "";
    loginError.textContent = "";

    const email = document.getElementById("email").value.trim();
    if (!email) {
      loginError.textContent = "Entrez votre e-mail admin pour recevoir le lien.";
      return;
    }

    const redirectTo = `${window.location.origin}/admin.html`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });

    if (error) {
      loginError.textContent = "Échec de l'envoi du lien de réinitialisation.";
      return;
    }

    if (adminResetMsg) {
      adminResetMsg.style.color = "var(--electric-blue)";
      adminResetMsg.textContent =
        "Lien envoyé ! Vérifiez votre boîte mail (et les spams).";
    }
  });
}