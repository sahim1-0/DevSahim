import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from "./config.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");
const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const errorEl = document.getElementById("auth-error");
const successEl = document.getElementById("auth-success");

function clearMessages() {
  errorEl.textContent = "";
  successEl.textContent = "";
}

tabLogin.addEventListener("click", () => {
  clearMessages();
  tabLogin.classList.add("active");
  tabRegister.classList.remove("active");
  loginForm.classList.remove("hidden");
  registerForm.classList.add("hidden");
});

tabRegister.addEventListener("click", () => {
  clearMessages();
  tabRegister.classList.add("active");
  tabLogin.classList.remove("active");
  registerForm.classList.remove("hidden");
  loginForm.classList.add("hidden");
});

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMessages();

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    errorEl.textContent = "Connexion impossible : vérifiez votre e-mail et mot de passe.";
    return;
  }

  successEl.textContent = "Connexion réussie !";
});

registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMessages();

  const fullName = document.getElementById("reg-name").value.trim();
  const phone = document.getElementById("reg-phone").value.trim();
  const email = document.getElementById("reg-email").value.trim();
  const password = document.getElementById("reg-password").value;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        phone: phone || null,
      },
    },
  });

  if (error) {
    errorEl.textContent = error.message || "Erreur lors de l'inscription.";
    return;
  }

  if (data?.user) {
    registerForm.reset();
    successEl.textContent =
      "Compte créé ! Si la confirmation par e-mail est activée dans Supabase, validez votre boîte mail.";
  }
});
const forgotPasswordBtn = document.getElementById("forgot-password-btn");

if (forgotPasswordBtn) {
  forgotPasswordBtn.addEventListener("click", async () => {
    clearMessages();
    const email = document.getElementById("login-email").value.trim();

    if (!email) {
      errorEl.textContent = "Saisissez d'abord votre adresse e-mail dans le champ ci-dessus.";
      return;
    }

    const redirectTo = `${window.location.origin}/auth.html`;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });

    if (error) {
      errorEl.textContent = "Impossible d'envoyer l'e-mail de réinitialisation.";
      return;
    }

    successEl.textContent =
      "Si ce compte existe, un lien de réinitialisation vient d'être envoyé par e-mail.";
  });
}