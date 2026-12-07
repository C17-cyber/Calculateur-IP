/* ==========================================================================
   Calculateur IP · Interface (Marwan · C17)
   --------------------------------------------------------------------------
   Ce fichier gère UNIQUEMENT l'interface : navigation, formulaires,
   affichage des résultats et connexion aux modules de calcul.

   Aucun calcul réseau n'est effectué ici. Les calculs sont fournis par :
     - js/ipv4.js   → Tom      → window.calculerIPv4(ip, cidr)
     - js/subnet.js → Socrates → window.decouperSousReseaux(ip, cidr, nombre)

   Le contrat complet (paramètres, objets retournés) est décrit dans
   docs/INTEGRATION.md.
   ========================================================================== */

(function () {
  "use strict";

  /* ------------------------------------------------------------------------
     1. Modules de calcul (points d'intégration)
     ------------------------------------------------------------------------ */

  var MODULES = {
    ipv4: {
      file: "js/ipv4.js",
      fn: "calculerIPv4",
      owner: "Tom",
      label: "calcul IPv4",
      ready: false
    },
    subnet: {
      file: "js/subnet.js",
      fn: "decouperSousReseaux",
      owner: "Socrates",
      label: "découpage en sous-réseaux",
      ready: false
    }
  };

  function isAvailable(mod) {
    return typeof window[mod.fn] === "function";
  }

  function setModuleStatus(key) {
    var mod = MODULES[key];
    mod.ready = isAvailable(mod);
    var el = document.querySelector('.module-status[data-module="' + key + '"]');
    if (!el) return;
    el.classList.toggle("is-ready", mod.ready);
    el.classList.toggle("is-waiting", !mod.ready);
    el.querySelector(".module-state").textContent = mod.ready ? "Connecté" : "En attente";
    el.title = mod.ready
      ? "Module " + mod.label + " connecté (" + mod.file + ")"
      : "Module " + mod.label + " non connecté : " + mod.file + " doit définir window." + mod.fn + "()";
  }

  /* Charge le fichier d'un module s'il existe. Son absence n'est pas une
     erreur : l'interface reste utilisable et affiche un état « en attente ». */
  function loadModule(key) {
    var mod = MODULES[key];
    if (isAvailable(mod)) {
      setModuleStatus(key);
      return;
    }
    var script = document.createElement("script");
    script.src = mod.file;
    script.async = true;
    script.onload = script.onerror = function () { setModuleStatus(key); };
    document.body.appendChild(script);
  }

  /* Appelle un module en acceptant un résultat direct ou une Promise. */
  function callModule(key, args) {
    var mod = MODULES[key];
    try {
      return Promise.resolve(window[mod.fn].apply(null, args));
    } catch (err) {
      return Promise.reject(err);
    }
  }

  /* ------------------------------------------------------------------------
     2. Données d'exemple (aperçu visuel uniquement, valeurs fixes)
     Elles reprennent l'exemple du README et servent à présenter l'interface
     tant que les modules ne sont pas encore intégrés. Aucun calcul.
     ------------------------------------------------------------------------ */

  var EXAMPLES = {
    ipv4: {
      input: { ip: "192.168.1.10", cidr: "24" },
      result: {
        adresse_reseau: "192.168.1.0",
        adresse_broadcast: "192.168.1.255",
        premiere_ip_utile: "192.168.1.1",
        derniere_ip_utile: "192.168.1.254",
        nombre_hotes_utilisables: 254,
        masque_decimal: "255.255.255.0",
        cidr: "/24"
      }
    },
    subnet: {
      input: { ip: "192.168.1.0", cidr: "24", count: "4" },
      result: {
        reseau_origine: "192.168.1.0/24",
        nouveau_cidr: "/26",
        nouveau_masque: "255.255.255.192",
        hotes_par_sous_reseau: 62,
        sous_reseaux: [
          { adresse_reseau: "192.168.1.0", cidr: "/26", premiere_ip_utile: "192.168.1.1", derniere_ip_utile: "192.168.1.62", adresse_broadcast: "192.168.1.63", nombre_hotes_utilisables: 62 },
          { adresse_reseau: "192.168.1.64", cidr: "/26", premiere_ip_utile: "192.168.1.65", derniere_ip_utile: "192.168.1.126", adresse_broadcast: "192.168.1.127", nombre_hotes_utilisables: 62 },
          { adresse_reseau: "192.168.1.128", cidr: "/26", premiere_ip_utile: "192.168.1.129", derniere_ip_utile: "192.168.1.190", adresse_broadcast: "192.168.1.191", nombre_hotes_utilisables: 62 },
          { adresse_reseau: "192.168.1.192", cidr: "/26", premiere_ip_utile: "192.168.1.193", derniere_ip_utile: "192.168.1.254", adresse_broadcast: "192.168.1.255", nombre_hotes_utilisables: 62 }
        ]
      }
    }
  };

  /* ------------------------------------------------------------------------
     3. Navigation (routage par ancre : #accueil, #ipv4, #sous-reseaux, #equipe)
     ------------------------------------------------------------------------ */

  var ROUTES = ["accueil", "ipv4", "sous-reseaux", "equipe"];
  var TITLES = {
    "accueil": "Calculateur IP · C17 Network Lab",
    "ipv4": "Calcul IPv4 · Calculateur IP",
    "sous-reseaux": "Sous-réseaux · Calculateur IP",
    "equipe": "Projet & équipe · Calculateur IP"
  };

  function currentRoute() {
    var hash = window.location.hash.replace("#", "");
    return ROUTES.indexOf(hash) !== -1 ? hash : "accueil";
  }

  function showRoute(route, focus) {
    document.querySelectorAll(".view").forEach(function (view) {
      var active = view.dataset.view === route;
      view.hidden = !active;
      view.classList.remove("is-entering");
      if (active) {
        void view.offsetWidth; // relance l'animation d'entrée
        view.classList.add("is-entering");
      }
    });
    document.querySelectorAll(".nav-link").forEach(function (link) {
      var active = link.dataset.route === route;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    document.title = TITLES[route];
    if (focus) {
      var heading = document.querySelector('[data-view="' + route + '"] h1');
      if (heading) {
        heading.setAttribute("tabindex", "-1");
        heading.focus({ preventScroll: true });
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  window.addEventListener("hashchange", function () { showRoute(currentRoute(), true); });

  /* ------------------------------------------------------------------------
     4. Outils d'interface
     ------------------------------------------------------------------------ */

  // Contrôle de saisie de l'interface (format seulement). La validation
  // métier complète reste de la responsabilité des modules de calcul.
  var IPV4_FORMAT = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

  function readInt(value, min, max) {
    if (!/^\d+$/.test(value)) return null;
    var n = parseInt(value, 10);
    return n >= min && (max === undefined || n <= max) ? n : null;
  }

  function formatValue(value) {
    if (value === undefined || value === null || value === "") return "—";
    if (typeof value === "number") return value.toLocaleString("fr-FR");
    return String(value);
  }

  function formatCidr(value) {
    if (value === undefined || value === null || value === "") return "—";
    var s = String(value);
    return s.charAt(0) === "/" ? s : "/" + s;
  }

  function showFormError(form, message, input) {
    var box = form.querySelector(".form-error");
    form.querySelectorAll("input").forEach(function (i) { i.removeAttribute("aria-invalid"); });
    if (!message) {
      box.hidden = true;
      box.textContent = "";
      return;
    }
    box.textContent = message;
    box.hidden = false;
    if (input) {
      input.setAttribute("aria-invalid", "true");
      input.focus();
    }
  }

  function setBadge(id, text, kind) {
    var badge = document.getElementById(id);
    if (!text) {
      badge.hidden = true;
      return;
    }
    badge.textContent = text;
    badge.className = "badge" + (kind ? " is-" + kind : "");
    badge.hidden = false;
  }

  /* Affiche un état (attente, module absent, erreur) dans un panneau. */
  function setState(id, kind, title, text, exampleKey) {
    var box = document.getElementById(id);
    box.className = "results-state" + (kind ? " is-" + kind : "");
    box.textContent = "";
    if (!kind) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    if (title) {
      var strong = document.createElement("strong");
      strong.textContent = title;
      box.appendChild(strong);
    }
    if (text) {
      var p = document.createElement("p");
      p.textContent = text;
      box.appendChild(p);
    }
    if (exampleKey) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-link";
      btn.textContent = "Afficher un exemple de résultat";
      btn.addEventListener("click", function () { showExample(exampleKey); });
      var wrap = document.createElement("p");
      wrap.appendChild(btn);
      box.appendChild(wrap);
    }
  }

  var COPY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';

  function copyText(text, btn) {
    var done = function () {
      btn.classList.add("is-copied");
      btn.setAttribute("aria-label", "Copié");
      setTimeout(function () {
        btn.classList.remove("is-copied");
        btn.setAttribute("aria-label", "Copier la valeur");
      }, 1400);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, function () {});
    } else {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); done(); } catch (e) { /* ignoré */ }
      document.body.removeChild(ta);
    }
  }

  /* Barre des 32 bits : visualise la partie réseau / hôte du masque saisi. */
  function initBitbars() {
    document.querySelectorAll("[data-bitbar]").forEach(function (bar) {
      for (var i = 0; i < 32; i++) bar.appendChild(document.createElement("span"));
      var input = document.getElementById(bar.dataset.bitbar);
      var update = function () {
        var n = readInt(input.value.trim(), 0, 32);
        var cells = bar.children;
        for (var j = 0; j < 32; j++) cells[j].classList.toggle("is-net", n !== null && j < n);
      };
      input.addEventListener("input", update);
      input.form.addEventListener("reset", function () { setTimeout(update, 0); });
      update();
    });
  }

  /* ------------------------------------------------------------------------
     5. Module 01 · Calcul IPv4
     ------------------------------------------------------------------------ */

  var formIPv4 = document.getElementById("form-ipv4");
  var ipv4Cards = document.querySelectorAll("#ipv4-results .result-card");
  var ipv4Extra = document.getElementById("ipv4-extra");

  function initResultCards() {
    ipv4Cards.forEach(function (card) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "copy-btn";
      btn.setAttribute("aria-label", "Copier la valeur");
      btn.innerHTML = COPY_ICON;
      btn.hidden = true;
      btn.addEventListener("click", function () {
        copyText(card.querySelector("dd").textContent, btn);
      });
      card.appendChild(btn);
    });
  }

  function clearIPv4() {
    ipv4Cards.forEach(function (card) {
      card.querySelector("dd").textContent = "—";
      card.classList.add("is-empty");
      card.classList.remove("is-filled");
      card.querySelector(".copy-btn").hidden = true;
    });
    ipv4Extra.hidden = true;
    ipv4Extra.textContent = "";
  }

  function renderIPv4(result) {
    ipv4Cards.forEach(function (card, i) {
      var key = card.dataset.key;
      var value = key === "cidr" ? formatCidr(result[key]) : formatValue(result[key]);
      var dd = card.querySelector("dd");
      dd.textContent = value;
      card.classList.toggle("is-empty", value === "—");
      card.querySelector(".copy-btn").hidden = value === "—";
      card.classList.remove("is-filled");
      void card.offsetWidth;
      card.style.setProperty("--i", i);
      card.classList.add("is-filled");
    });

    // Informations complémentaires facultatives fournies par le module.
    var extras = [
      ["classe", "Classe"],
      ["type_ip", "Type d'adresse"],
      ["routable_public", "Routable sur Internet"],
      ["explication_routabilite", "Explication"]
    ];
    var dl = document.createElement("dl");
    extras.forEach(function (pair) {
      if (result[pair[0]] === undefined || result[pair[0]] === null || result[pair[0]] === "") return;
      var dt = document.createElement("dt");
      dt.textContent = pair[1];
      var dd = document.createElement("dd");
      var v = result[pair[0]];
      dd.textContent = typeof v === "boolean" ? (v ? "Oui" : "Non") : String(v);
      dl.appendChild(dt);
      dl.appendChild(dd);
    });
    ipv4Extra.textContent = "";
    if (dl.children.length) {
      ipv4Extra.appendChild(dl);
      ipv4Extra.hidden = false;
    } else {
      ipv4Extra.hidden = true;
    }
  }

  formIPv4.addEventListener("submit", function (e) {
    e.preventDefault();
    var ipInput = formIPv4.elements.ip;
    var cidrInput = formIPv4.elements.cidr;
    var ip = ipInput.value.trim();
    var cidrRaw = cidrInput.value.trim();

    if (!ip) return showFormError(formIPv4, "Veuillez saisir une adresse IP.", ipInput);
    if (!IPV4_FORMAT.test(ip)) return showFormError(formIPv4, "Format d'adresse IPv4 invalide (ex. 192.168.1.10).", ipInput);
    var cidr = readInt(cidrRaw, 0, 32);
    if (cidr === null) return showFormError(formIPv4, "Le masque CIDR doit être un nombre entier entre 0 et 32.", cidrInput);
    showFormError(formIPv4, null);

    setModuleStatus("ipv4");
    if (!MODULES.ipv4.ready) {
      clearIPv4();
      setBadge("ipv4-badge", "Module en attente", "demo");
      setState("ipv4-state", "waiting",
        "Module de calcul IPv4 non connecté.",
        "Votre saisie (" + ip + "/" + cidr + ") est valide. Les résultats s'afficheront dès l'intégration du module de " +
        MODULES.ipv4.owner + " (" + MODULES.ipv4.file + ").", "ipv4");
      return;
    }

    callModule("ipv4", [ip, cidr]).then(function (result) {
      if (!result || typeof result !== "object") throw new Error("Réponse du module inattendue.");
      if (result.erreur) {
        clearIPv4();
        setBadge("ipv4-badge", "Erreur", null);
        setState("ipv4-state", "error", "Calcul impossible", String(result.erreur));
        return;
      }
      setState("ipv4-state", null);
      setBadge("ipv4-badge", ip + "/" + cidr, "ok");
      renderIPv4(result);
    }).catch(function (err) {
      clearIPv4();
      setBadge("ipv4-badge", "Erreur", null);
      setState("ipv4-state", "error", "Le module IPv4 a rencontré une erreur.", err && err.message ? err.message : String(err));
    });
  });

  formIPv4.addEventListener("reset", function () {
    showFormError(formIPv4, null);
    clearIPv4();
    setBadge("ipv4-badge", null);
    var box = document.getElementById("ipv4-state");
    box.className = "results-state";
    box.hidden = false;
    box.innerHTML = "<p>Les résultats s'afficheront ici après le calcul.</p>";
  });

  /* ------------------------------------------------------------------------
     6. Module 02 · Sous-réseaux
     ------------------------------------------------------------------------ */

  var formSubnet = document.getElementById("form-subnet");
  var subnetSummary = document.getElementById("subnet-summary");
  var subnetTableWrap = document.getElementById("subnet-table-wrap");
  var subnetBody = document.getElementById("subnet-tbody");

  function clearSubnet() {
    subnetSummary.hidden = true;
    subnetTableWrap.hidden = true;
    subnetBody.textContent = "";
  }

  function renderSubnet(result, origin) {
    var rows = Array.isArray(result.sous_reseaux) ? result.sous_reseaux : [];
    var first = rows[0] || {};

    var summary = {
      reseau_origine: result.reseau_origine || origin,
      nouveau_cidr: formatCidr(result.nouveau_cidr || first.cidr),
      nouveau_masque: formatValue(result.nouveau_masque || first.masque_decimal),
      hotes_par_sous_reseau: formatValue(
        result.hotes_par_sous_reseau !== undefined ? result.hotes_par_sous_reseau : first.nombre_hotes_utilisables)
    };
    subnetSummary.querySelectorAll("[data-sum]").forEach(function (el) {
      el.textContent = summary[el.dataset.sum] || "—";
    });
    subnetSummary.hidden = false;

    var frag = document.createDocumentFragment();
    rows.forEach(function (row, i) {
      var tr = document.createElement("tr");
      var cells = [
        [row.numero !== undefined ? row.numero : i + 1, ""],
        [formatValue(row.adresse_reseau) + (row.cidr !== undefined ? formatCidr(row.cidr) : ""), "net"],
        [formatValue(row.premiere_ip_utile), ""],
        [formatValue(row.derniere_ip_utile), ""],
        [formatValue(row.adresse_broadcast), ""],
        [formatValue(row.nombre_hotes_utilisables), "num"]
      ];
      cells.forEach(function (c) {
        var td = document.createElement("td");
        td.textContent = c[0];
        if (c[1]) td.className = c[1];
        tr.appendChild(td);
      });
      if (i < 40) {
        tr.style.setProperty("--i", i);
        tr.classList.add("is-filled");
      }
      frag.appendChild(tr);
    });
    subnetBody.textContent = "";
    subnetBody.appendChild(frag);
    subnetTableWrap.hidden = rows.length === 0;
    if (!rows.length) setState("subnet-state", "error", "Aucun sous-réseau retourné par le module.", null);
  }

  formSubnet.addEventListener("submit", function (e) {
    e.preventDefault();
    var ipInput = formSubnet.elements.ip;
    var cidrInput = formSubnet.elements.cidr;
    var countInput = formSubnet.elements.count;
    var ip = ipInput.value.trim();

    if (!ip) return showFormError(formSubnet, "Veuillez saisir une adresse réseau.", ipInput);
    if (!IPV4_FORMAT.test(ip)) return showFormError(formSubnet, "Format d'adresse IPv4 invalide (ex. 192.168.1.0).", ipInput);
    var cidr = readInt(cidrInput.value.trim(), 0, 32);
    if (cidr === null) return showFormError(formSubnet, "Le masque CIDR doit être un nombre entier entre 0 et 32.", cidrInput);
    var count = readInt(countInput.value.trim(), 1);
    if (count === null) return showFormError(formSubnet, "Le nombre de sous-réseaux doit être un entier supérieur ou égal à 1.", countInput);
    showFormError(formSubnet, null);

    var origin = ip + "/" + cidr;

    setModuleStatus("subnet");
    if (!MODULES.subnet.ready) {
      clearSubnet();
      setBadge("subnet-badge", "Module en attente", "demo");
      setState("subnet-state", "waiting",
        "Module de sous-réseaux non connecté.",
        "Votre saisie (" + origin + " en " + count + " sous-réseaux) est valide. Le tableau s'affichera dès l'intégration du module de " +
        MODULES.subnet.owner + " (" + MODULES.subnet.file + ").", "subnet");
      return;
    }

    callModule("subnet", [ip, cidr, count]).then(function (result) {
      if (!result || typeof result !== "object") throw new Error("Réponse du module inattendue.");
      if (result.erreur) {
        clearSubnet();
        setBadge("subnet-badge", "Erreur", null);
        setState("subnet-state", "error", "Découpage impossible", String(result.erreur));
        return;
      }
      setState("subnet-state", null);
      var n = Array.isArray(result.sous_reseaux) ? result.sous_reseaux.length : 0;
      setBadge("subnet-badge", n + " sous-réseau" + (n > 1 ? "x" : ""), "ok");
      renderSubnet(result, origin);
    }).catch(function (err) {
      clearSubnet();
      setBadge("subnet-badge", "Erreur", null);
      setState("subnet-state", "error", "Le module de sous-réseaux a rencontré une erreur.", err && err.message ? err.message : String(err));
    });
  });

  formSubnet.addEventListener("reset", function () {
    showFormError(formSubnet, null);
    clearSubnet();
    setBadge("subnet-badge", null);
    var box = document.getElementById("subnet-state");
    box.className = "results-state";
    box.hidden = false;
    box.innerHTML = "<p>Le tableau des sous-réseaux s'affichera ici.</p>";
  });

  /* ------------------------------------------------------------------------
     7. Exemples (aperçu de l'interface sans module connecté)
     ------------------------------------------------------------------------ */

  function showExample(key) {
    var ex = EXAMPLES[key];
    if (key === "ipv4") {
      formIPv4.elements.ip.value = ex.input.ip;
      formIPv4.elements.cidr.value = ex.input.cidr;
      formIPv4.elements.cidr.dispatchEvent(new Event("input"));
      setState("ipv4-state", "waiting", "Exemple statique", "Valeurs d'exemple fixes (README) pour présenter l'affichage. Elles ne proviennent d'aucun calcul.");
      setBadge("ipv4-badge", "Exemple", "demo");
      renderIPv4(ex.result);
    } else {
      formSubnet.elements.ip.value = ex.input.ip;
      formSubnet.elements.cidr.value = ex.input.cidr;
      formSubnet.elements.count.value = ex.input.count;
      setState("subnet-state", "waiting", "Exemple statique", "Valeurs d'exemple fixes pour présenter le tableau. Elles ne proviennent d'aucun calcul.");
      setBadge("subnet-badge", "Exemple", "demo");
      renderSubnet(ex.result, ex.input.ip + "/" + ex.input.cidr);
    }
  }

  /* ------------------------------------------------------------------------
     8. Démarrage
     ------------------------------------------------------------------------ */

  initBitbars();
  initResultCards();
  clearIPv4();
  showRoute(currentRoute(), false);
  loadModule("ipv4");
  loadModule("subnet");
})();
