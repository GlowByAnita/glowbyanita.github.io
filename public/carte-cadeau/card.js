// Petites aides communes aux pages carte cadeau
window.GC = {
  OCC: ["Noël", "Saint-Valentin", "Fête des grands-mères", "Fête des mères", "Fête des pères", "Anniversaire", "Mariage", "Naissance / baby shower", "Juste pour faire plaisir"],
  eur: n => (+n).toLocaleString("fr-FR") + " €",
  day: iso => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }),
  okMail: s => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s),
  el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; },
  // Dessine la carte (brune, ruban doré, arches) dans un conteneur
  card(box, amount, sub) {
    box.textContent = "";
    const z = GC.el("div", "zone"), k = GC.el("div", "gcard");
    k.append(GC.el("span", "rib"), GC.el("span", "brand", "GLOW BY ANITA"));
    const t = GC.el("span", "t", "Carte"); t.appendChild(GC.el("i", null, "cadeau")); k.appendChild(t);
    k.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 100 52" aria-hidden="true"><g fill="none" stroke-width="3"><path d="M4 50 A46 46 0 0 1 96 50" stroke="#fbf3ed"/><path d="M18 50 A32 32 0 0 1 82 50" stroke="#b88a4e"/><path d="M32 50 A18 18 0 0 1 68 50" stroke="#fbf3ed"/></g></svg>');
    k.append(GC.el("span", "sub", sub || "Valable 1 an"), GC.el("span", "amt", amount ? GC.eur(amount) : "… €"));
    z.appendChild(k); box.appendChild(z);
  },
  async api(path, body) {
    const r = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
    let j = {}; try { j = await r.json(); } catch (e) {}
    if (!r.ok) throw new Error((j.error || "Une erreur est survenue. Réessayez dans un instant.") + (j.detail ? " (" + j.detail + ")" : ""));
    return j;
  }
};
