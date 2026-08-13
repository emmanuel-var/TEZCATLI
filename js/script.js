// Tezcatli Burguer's — site interactions
document.addEventListener("DOMContentLoaded", () => {

  /* Sticky header background on scroll ----------------------------------- */
  const header = document.getElementById("siteHeader");
  const onScroll = () => {
    if (window.scrollY > 40) header.classList.add("scrolled");
    else header.classList.remove("scrolled");
  };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* Mobile nav toggle ------------------------------------------------------ */
  const navToggle = document.getElementById("navToggle");
  const mainNav = document.getElementById("mainNav");
  if (navToggle && mainNav) {
    navToggle.addEventListener("click", () => {
      const isOpen = mainNav.classList.toggle("open");
      navToggle.classList.toggle("open", isOpen);
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });
    mainNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        mainNav.classList.remove("open");
        navToggle.classList.remove("open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* Menu category tabs ------------------------------------------------------ */
  const tabs = document.querySelectorAll(".menu-tab");
  const panels = document.querySelectorAll(".menu-panel");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.classList.remove("active"));
      panels.forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      const target = document.getElementById(`panel-${tab.dataset.target}`);
      if (target) target.classList.add("active");
    });
  });

  /* Highlight today's hours row -------------------------------------------- */
  const today = new Date().getDay(); // 0 = domingo ... 6 = sabado
  const row = document.querySelector(`#hoursTable tr[data-day="${today}"]`);
  if (row) row.classList.add("today");

  /* Footer year ------------------------------------------------------------- */
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* =========================================================================
     Carrito de orden — arma tu pedido y envíalo por WhatsApp
     ========================================================================= */

  const WHATSAPP_NUMBER = "525630094444";
  const STORAGE_KEY = "tezcatliCart";

  const Cart = {
    items: {}, // { "Nombre del producto": { price: Number, qty: Number } }

    load() {
      try {
        this.items = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
      } catch (e) {
        this.items = {};
      }
    },

    persist() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.items));
    },

    add(name, price) {
      if (!this.items[name]) this.items[name] = { price, qty: 0 };
      this.items[name].qty += 1;
      this.persist();
      this.render();
    },

    remove(name) {
      if (!this.items[name]) return;
      this.items[name].qty -= 1;
      if (this.items[name].qty <= 0) delete this.items[name];
      this.persist();
      this.render();
    },

    deleteItem(name) {
      delete this.items[name];
      this.persist();
      this.render();
    },

    clear() {
      this.items = {};
      this.persist();
      this.render();
    },

    getQty(name) {
      return this.items[name] ? this.items[name].qty : 0;
    },

    subtotal() {
      return Object.values(this.items).reduce((sum, i) => sum + i.price * i.qty, 0);
    },

    count() {
      return Object.values(this.items).reduce((sum, i) => sum + i.qty, 0);
    },

    render() {
      // Badge on floating button
      const badge = document.getElementById("cartBadge");
      if (badge) badge.textContent = this.count();

      // Every stepper on the page (menu items + featured cards)
      document.querySelectorAll(".item-order[data-cart-name]").forEach((wrap) => {
        const qty = this.getQty(wrap.dataset.cartName);
        const qtyEl = wrap.querySelector(".qty-value");
        if (qtyEl) qtyEl.textContent = qty;
        wrap.classList.toggle("has-qty", qty > 0);
      });

      renderCartPanel();
    }
  };

  function parsePrice(text) {
    const match = (text || "").match(/\d+/);
    return match ? parseInt(match[0], 10) : 0;
  }

  function buildStepper(name, price) {
    const wrap = document.createElement("div");
    wrap.className = "item-order";
    wrap.dataset.cartName = name;
    wrap.dataset.cartPrice = String(price);
    wrap.innerHTML =
      '<button type="button" class="qty-btn minus" aria-label="Quitar">−</button>' +
      '<span class="qty-value">0</span>' +
      '<button type="button" class="qty-btn plus" aria-label="Agregar">+</button>';
    return wrap;
  }

  // Inject "add to order" steppers into every orderable menu item ----------
  document.querySelectorAll(".menu-list:not(.no-order) .menu-item").forEach((item) => {
    const nameEl = item.querySelector(".menu-item-info h4");
    const priceEl = item.querySelector(".menu-item-price");
    if (!nameEl || !priceEl) return;

    const rawName = nameEl.childNodes[0]
      ? nameEl.childNodes[0].textContent.trim()
      : nameEl.textContent.trim();
    const price = parsePrice(priceEl.textContent);
    if (!price) return;

    const hasVariants = !!priceEl.querySelector("small");
    const cartName = hasVariants ? `${rawName} (precio base, confirmar variante)` : rawName;

    item.appendChild(buildStepper(cartName, price));
  });

  // Inject steppers into the three featured burger cards --------------------
  document.querySelectorAll(".featured-card").forEach((card) => {
    const nameEl = card.querySelector("h3");
    const priceEl = card.querySelector(".price");
    const footer = card.querySelector(".featured-footer");
    if (!nameEl || !priceEl || !footer) return;

    const name = nameEl.textContent.trim();
    const price = parsePrice(priceEl.textContent);
    if (!price) return;

    footer.appendChild(buildStepper(name, price));
  });

  // Delegate +/- clicks (menu items & featured cards only — the cart panel's
  // own list has its own handler below, so it isn't double-counted here) ------
  document.addEventListener("click", (e) => {
    const wrap = e.target.closest(".item-order[data-cart-name]");
    if (!wrap) return;
    if (e.target.closest(".qty-btn.plus")) {
      Cart.add(wrap.dataset.cartName, parseFloat(wrap.dataset.cartPrice));
    } else if (e.target.closest(".qty-btn.minus")) {
      Cart.remove(wrap.dataset.cartName);
    }
  });

  // Cart panel (the "order form") --------------------------------------------
  const cartFab = document.getElementById("cartFab");
  const cartBackdrop = document.getElementById("cartBackdrop");
  const cartModal = document.getElementById("cartModal");
  const cartClose = document.getElementById("cartClose");
  const cartEmpty = document.getElementById("cartEmpty");
  const cartItemsEl = document.getElementById("cartItems");
  const cartSummary = document.getElementById("cartSummary");
  const cartSubtotalEl = document.getElementById("cartSubtotal");
  const cartDeliveryEl = document.getElementById("cartDelivery");
  const cartTotalEl = document.getElementById("cartTotal");
  const deliveryZoneEl = document.getElementById("deliveryZone");
  const addressField = document.getElementById("addressField");
  const custNameEl = document.getElementById("custName");
  const custAddressEl = document.getElementById("custAddress");
  const custNotesEl = document.getElementById("custNotes");
  const checkoutBtn = document.getElementById("checkoutWhatsapp");
  const cartClearBtn = document.getElementById("cartClear");

  function openCart() {
    cartModal.classList.add("open");
    cartBackdrop.classList.add("open");
    document.body.classList.add("cart-open");
    cartModal.setAttribute("aria-hidden", "false");
  }

  function closeCart() {
    cartModal.classList.remove("open");
    cartBackdrop.classList.remove("open");
    document.body.classList.remove("cart-open");
    cartModal.setAttribute("aria-hidden", "true");
  }

  document.querySelectorAll(".cart-open-trigger").forEach((trigger) => {
    trigger.addEventListener("click", (e) => {
      e.preventDefault();
      openCart();
    });
  });
  if (cartFab) cartFab.addEventListener("click", openCart);
  if (cartClose) cartClose.addEventListener("click", closeCart);
  if (cartBackdrop) cartBackdrop.addEventListener("click", closeCart);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeCart();
  });

  function money(n) {
    return `$${n.toLocaleString("es-MX")}`;
  }

  function renderCartPanel() {
    if (!cartItemsEl) return;
    const names = Object.keys(Cart.items);

    if (names.length === 0) {
      cartEmpty.hidden = false;
      cartSummary.hidden = true;
      cartItemsEl.innerHTML = "";
      return;
    }

    cartEmpty.hidden = true;
    cartSummary.hidden = false;

    cartItemsEl.innerHTML = names
      .map((name) => {
        const it = Cart.items[name];
        return `
          <li class="cart-item" data-name="${escapeHtml(name)}">
            <div class="cart-item-name">${escapeHtml(name)}<small>${money(it.price)} c/u</small></div>
            <div class="cart-item-controls">
              <button type="button" class="qty-btn minus" data-cart-name="${escapeHtml(name)}">−</button>
              <span class="qty-value">${it.qty}</span>
              <button type="button" class="qty-btn plus" data-cart-name="${escapeHtml(name)}">+</button>
            </div>
            <div class="cart-item-price">${money(it.price * it.qty)}</div>
          </li>`;
      })
      .join("");

    updateTotals();
  }

  // +/- and price updates inside the cart list itself (event delegation, separate
  // from the generic .item-order handler above because these rows lack that wrapper)
  if (cartItemsEl) {
    cartItemsEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".qty-btn");
      if (!btn || !btn.dataset.cartName) return;
      if (btn.classList.contains("plus")) {
        const price = Cart.items[btn.dataset.cartName].price;
        Cart.add(btn.dataset.cartName, price);
      } else {
        Cart.remove(btn.dataset.cartName);
      }
    });
  }

  function updateAddressVisibility() {
    if (!addressField || !deliveryZoneEl) return;
    addressField.style.display = deliveryZoneEl.value === "0" ? "none" : "flex";
  }

  function updateTotals() {
    const subtotal = Cart.subtotal();
    const delivery = deliveryZoneEl ? parseInt(deliveryZoneEl.value, 10) || 0 : 0;
    if (cartSubtotalEl) cartSubtotalEl.textContent = money(subtotal);
    if (cartDeliveryEl) cartDeliveryEl.textContent = money(delivery);
    if (cartTotalEl) cartTotalEl.textContent = money(subtotal + delivery);
    updateAddressVisibility();
  }

  if (deliveryZoneEl) {
    deliveryZoneEl.addEventListener("change", updateTotals);
  }

  if (cartClearBtn) {
    cartClearBtn.addEventListener("click", () => {
      if (confirm("¿Vaciar tu orden?")) Cart.clear();
    });
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function buildWhatsappMessage() {
    const lines = ["¡Hola! Quiero hacer un pedido en Tezcatli Burguer's:", ""];
    Object.entries(Cart.items).forEach(([name, it]) => {
      lines.push(`• ${it.qty} x ${name} — ${money(it.price * it.qty)}`);
    });
    const subtotal = Cart.subtotal();
    const delivery = deliveryZoneEl ? parseInt(deliveryZoneEl.value, 10) || 0 : 0;
    const zoneLabel = deliveryZoneEl ? deliveryZoneEl.options[deliveryZoneEl.selectedIndex].text : "";

    lines.push("");
    lines.push(`Subtotal: ${money(subtotal)}`);
    lines.push(`Envío (${zoneLabel}): ${money(delivery)}`);
    lines.push(`Total: ${money(subtotal + delivery)}`);

    const name = custNameEl ? custNameEl.value.trim() : "";
    const address = custAddressEl ? custAddressEl.value.trim() : "";
    const notes = custNotesEl ? custNotesEl.value.trim() : "";

    lines.push("");
    if (name) lines.push(`Nombre: ${name}`);
    if (delivery > 0 && address) lines.push(`Dirección: ${address}`);
    if (notes) lines.push(`Notas: ${notes}`);

    return lines.join("\n");
  }

  if (checkoutBtn) {
    checkoutBtn.addEventListener("click", (e) => {
      if (Cart.count() === 0) {
        e.preventDefault();
        alert("Agrega al menos un producto a tu orden antes de continuar.");
        return;
      }
      const message = buildWhatsappMessage();
      checkoutBtn.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
    });
  }

  // Init -----------------------------------------------------------------------
  Cart.load();
  Cart.render();

});
