(() => {
  // ---------- menu on small screens ----------
  const bar = document.querySelector(".bt-top");
  const menu = document.querySelector(".bt-menu");
  if (bar && menu) {
    const open = (yes) => { bar.dataset.open = String(yes); menu.setAttribute("aria-expanded", String(yes)); };
    const isOpen = () => bar.dataset.open === "true";
    menu.addEventListener("click", () => open(!isOpen()));
    // a tap anywhere else, or Escape, closes it
    document.addEventListener("click", (e) => { if (isOpen() && !bar.contains(e.target)) open(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && isOpen()) { open(false); menu.focus(); } });
    // coming back with the browser's Back button starts closed
    addEventListener("pageshow", () => open(false));
  }

  // ---------- character select ----------
  const fighters = [...document.querySelectorAll(".ca-fighter")];
  const picks = [...document.querySelectorAll("[data-pick]")];
  let chosen = 0;
  function choose(n) {
    chosen = (n + picks.length) % picks.length;
    fighters.forEach((f, i) => { f.dataset.on = String(i === chosen); });
    picks.forEach((b, i) => b.setAttribute("aria-pressed", String(i === chosen)));
  }
  if (picks.length) {
  // the other fighters load quietly once the page is up, so switching is instant
  addEventListener("load", () => document.querySelectorAll('img[loading="lazy"]').forEach((img) => { img.loading = "eager"; }));
  picks.forEach((button, i) => button.addEventListener("click", () => choose(i)));
  document.querySelectorAll("[data-step]").forEach((b) => b.addEventListener("click", () => choose(chosen + Number(b.dataset.step))));
  document.querySelector(".ca-roster").addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    choose(chosen + (e.key === "ArrowRight" ? 1 : -1));
    picks[chosen].focus();
  });
  }

  // ---------- waitlist ----------
  const form = document.getElementById("waitlist-form");
  if (!form) return;
  const email = form.elements.email;
  const button = form.querySelector("button");
  const status = document.getElementById("form-status");
  const url = (window.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = (window.SUPABASE_KEY || "").trim();
  const secret = key.startsWith("sb_secret_");
  if (secret) console.error("js/config.js holds a SECRET Supabase key, and everyone can read that file. Delete that key in Supabase now and use the publishable one.");

  function say(text, state) {
    status.textContent = text;
    status.dataset.state = state || "";
    if (state === "error-field") {
      status.dataset.state = "error";
      email.setAttribute("aria-invalid", "true");
      email.focus();
    } else email.removeAttribute("aria-invalid");
  }

  form.noValidate = true;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const value = email.value.trim();
    if (!value) return say("Enter your email address.", "error-field");
    if (!email.checkValidity() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return say("That email doesn’t look complete. Check it and try again.", "error-field");
    }
    if (!url || !key || secret) return say("The waitlist isn’t open yet. Check back soon.", "error");

    button.disabled = true;
    say("Joining…");
    try {
      const response = await fetch(url + "/rest/v1/rpc/join_waitlist", {
        method: "POST",
        headers: { apikey: key, "Content-Type": "application/json" },
        body: JSON.stringify({ email: value, website: form.elements.website.value }),
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const answer = await response.json();
      if (answer === "ok") {
        form.reset();
        say("You’re on the waitlist.");
      } else if (answer === "invalid") {
        say("That email doesn’t look complete. Check it and try again.", "error-field");
      } else if (answer === "busy") {
        say("A lot of people are joining right now. Wait a minute and try again.", "error");
      } else throw new Error("Unexpected answer");
    } catch {
      say("We couldn’t reach the waitlist. Your email wasn’t confirmed, so try again in a few minutes.", "error");
    } finally {
      button.disabled = false;
    }
  });
})();
