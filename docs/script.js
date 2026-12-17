let products = window.HOLStore.getProducts();
const sizes = window.HOLStore.sizes;
const formatPrice = amount => `₦${amount.toLocaleString("en-NG")}`;
let storeSettings = window.HOLStore.getSettings();
const grid = document.querySelector("#product-grid");
const cartDrawer = document.querySelector(".cart-drawer");
const backdrop = document.querySelector(".drawer-backdrop");
const productDialog = document.querySelector(".product-dialog");
const checkoutDialog = document.querySelector(".checkout-dialog");
const campaignGrid = document.querySelector(".campaign-grid");
const galleryDialog = document.querySelector(".gallery-dialog");
const galleryViewerMedia = document.querySelector(".gallery-viewer-media");
let galleryItems = [];
let currentGalleryIndex = 0;
let cart = loadCart();
let activeCollection = "all";
let searchTerm = new URLSearchParams(window.location.search).get("q")?.trim().toLowerCase() || "";
let toastTimer;

function productSizes(product) {
  return Array.isArray(product.sizes) ? product.sizes.filter(size => sizes.includes(size)) : [...sizes];
}

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem("hol-cart") || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter(item => {
      const product = products.find(entry => entry.id === item.id);
      return product && productSizes(product).includes(item.size) && Number.isInteger(item.quantity) && item.quantity > 0;
    });
  } catch (error) {
    console.warn("Could not restore the saved shopping bag.", error);
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem("hol-cart", JSON.stringify(cart));
  } catch (error) {
    console.warn("Could not save the shopping bag.", error);
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function visibleProducts() {
  const selectedColours = [...document.querySelectorAll('input[name="colour"]:checked')].map(input => input.value);
  const selectedSizes = [...document.querySelectorAll('input[name="size"]:checked')].map(input => input.value);
  const list = products.filter(product => {
    const collectionMatch = activeCollection === "all" || product.category === activeCollection;
    const colourMatch = selectedColours.length === 0 || selectedColours.includes(product.colour.toLowerCase());
    const sizeMatch = selectedSizes.length === 0 || selectedSizes.some(size => productSizes(product).includes(size));
    const searchMatch = `${product.name} ${product.colour}`.toLowerCase().includes(searchTerm);
    return collectionMatch && colourMatch && sizeMatch && searchMatch;
  });
  const sort = document.querySelector("#sort-products").value;
  if (sort === "low") list.sort((a, b) => a.price - b.price);
  if (sort === "high") list.sort((a, b) => b.price - a.price);
  if (sort === "name") list.sort((a, b) => `${a.name} ${a.colour}`.localeCompare(`${b.name} ${b.colour}`));
  return list;
}

function renderProducts() {
  if (!grid) return;
  const visible = visibleProducts();
  document.querySelector(".result-count").textContent = `${visible.length} ${visible.length === 1 ? "piece" : "pieces"}`;
  document.querySelector(".empty-state").hidden = visible.length > 0;
  grid.innerHTML = visible.map(product => `
    <article class="product-card" data-product-id="${escapeHtml(product.id)}">
      <div class="product-image">
        <button class="product-view" type="button" data-open-product="${escapeHtml(product.id)}" aria-label="View ${escapeHtml(product.name)}, ${escapeHtml(product.colour)}">
        <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.colour)} ${escapeHtml(product.name.toLowerCase())} with House of Lords crown detail" loading="lazy">
        <span class="product-tag">${escapeHtml(product.badge)}</span>
        </button>
        <button class="quick-add" type="button" data-quick-add="${escapeHtml(product.id)}" aria-label="Quick add ${escapeHtml(product.name)}, ${escapeHtml(product.colour)}">+</button>
      </div>
      <div class="product-info">
        <span class="product-name">${escapeHtml(product.name)}</span><span class="product-price">${formatPrice(product.price)}</span>
        <span class="product-colour">${escapeHtml(product.colour)} · unisex fit</span>
        <span class="product-swatch" aria-label="${escapeHtml(product.colour)} colour"><i class="swatch swatch-${escapeHtml(product.colour.toLowerCase())}"></i></span>
      </div>
    </article>`).join("");
}

function findProduct(id) {
  return products.find(product => product.id === id);
}

function showToast(message) {
  const toast = document.querySelector(".toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

function initializeGallery() {
  if (!campaignGrid || !galleryDialog) return;
  galleryItems = [...campaignGrid.querySelectorAll(".campaign-card")].map((card, index) => {
    const image = card.querySelector("img");
    const caption = card.querySelector("figcaption")?.textContent.trim() || image.alt;
    card.dataset.galleryIndex = index;
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `View gallery image: ${caption}`);
    return { type: "image", url: image.src, caption, alt: image.alt };
  });
}

function renderGalleryItems(items) {
  if (!campaignGrid || !galleryDialog) return;
  items.forEach(item => {
    const index = galleryItems.push({
      type: item.media_type,
      url: item.url,
      caption: item.caption,
      alt: item.caption
    }) - 1;
    const card = document.createElement("figure");
    card.className = "campaign-card uploaded-campaign-card";
    card.dataset.galleryIndex = index;
    card.tabIndex = 0;
    card.setAttribute("role", "button");
    card.setAttribute("aria-label", `View gallery ${item.media_type}: ${item.caption}`);
    const media = document.createElement(item.media_type === "video" ? "video" : "img");
    media.src = item.url;
    if (item.media_type === "video") {
      media.muted = true;
      media.playsInline = true;
      media.preload = "metadata";
      const playIcon = document.createElement("span");
      playIcon.className = "gallery-play-icon";
      playIcon.setAttribute("aria-hidden", "true");
      playIcon.textContent = "▶";
      card.append(media, playIcon);
    } else {
      media.alt = item.caption;
      media.loading = "lazy";
      card.append(media);
    }
    const caption = document.createElement("figcaption");
    caption.textContent = item.caption;
    card.append(caption);
    campaignGrid.append(card);
  });
}

function showGalleryItem(index) {
  if (!galleryItems.length) return;
  currentGalleryIndex = (index + galleryItems.length) % galleryItems.length;
  const item = galleryItems[currentGalleryIndex];
  if (item.type === "video") {
    galleryViewerMedia.innerHTML = `<video src="${escapeHtml(item.url)}" controls autoplay playsinline></video>`;
  } else {
    galleryViewerMedia.innerHTML = `<img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.alt)}">`;
  }
  document.querySelector(".gallery-caption").textContent = item.caption;
  document.querySelector(".gallery-counter").textContent = `${currentGalleryIndex + 1} / ${galleryItems.length}`;
}

function openGallery(index) {
  showGalleryItem(index);
  galleryDialog.showModal();
  document.body.classList.add("gallery-open");
}

function closeGallery() {
  galleryDialog.close();
}

function addToCart(id, size) {
  const product = findProduct(id);
  if (!product || !productSizes(product).includes(size)) {
    showToast("That product or size is no longer available.");
    return;
  }
  const existing = cart.find(item => item.id === id && item.size === size);
  if (existing) existing.quantity += 1;
  else cart.push({ id, size, quantity: 1 });
  saveCart();
  renderCart();
  showToast(`${findProduct(id).name} added to your bag`);
}

function cartTotal() {
  return cart.reduce((total, item) => total + findProduct(item.id).price * item.quantity, 0);
}

function renderCart() {
  const itemCount = cart.reduce((total, item) => total + item.quantity, 0);
  document.querySelector(".cart-count").textContent = itemCount;
  document.querySelector(".drawer-item-count").textContent = `(${itemCount})`;
  document.querySelector(".cart-empty").hidden = itemCount > 0;
  document.querySelector(".cart-summary").hidden = itemCount === 0;
  document.querySelector(".cart-subtotal").textContent = formatPrice(cartTotal());
  document.querySelector(".cart-total-price").textContent = formatPrice(cartTotal());
  document.querySelector(".cart-items").innerHTML = cart.map(item => {
    const product = findProduct(item.id);
    return `<article class="cart-row">
      <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.colour)} ${escapeHtml(product.name)}" loading="lazy">
      <div class="cart-row-copy"><b>${escapeHtml(product.name)}</b><span>${escapeHtml(product.colour)} · Size ${escapeHtml(item.size)}</span>
        <div class="quantity-control" aria-label="Quantity">
          <button type="button" data-quantity="-1" data-id="${escapeHtml(item.id)}" data-size="${escapeHtml(item.size)}" aria-label="Remove one ${escapeHtml(product.name)}">−</button>
          <span>${item.quantity}</span>
          <button type="button" data-quantity="1" data-id="${escapeHtml(item.id)}" data-size="${escapeHtml(item.size)}" aria-label="Add one ${escapeHtml(product.name)}">+</button>
        </div>
      </div>
      <span class="cart-row-price">${formatPrice(product.price * item.quantity)}</span>
    </article>`;
  }).join("");
}

function renderCheckoutItems() {
  const checkoutItems = document.querySelector(".checkout-items");
  if (!checkoutItems) return;
  checkoutItems.innerHTML = cart.map(item => {
    const product = findProduct(item.id);
    return `<article class="checkout-item">
      <div><b>${escapeHtml(product.name)} · ${escapeHtml(product.colour)}</b><span>${item.quantity} × ${formatPrice(product.price)}</span></div>
      <label>Size
        <select data-checkout-size data-id="${escapeHtml(item.id)}" data-size="${escapeHtml(item.size)}" aria-label="Size for ${escapeHtml(product.name)}">
          ${productSizes(product).map(size => `<option value="${escapeHtml(size)}"${size === item.size ? " selected" : ""}>${escapeHtml(size)}</option>`).join("")}
        </select>
      </label>
    </article>`;
  }).join("");
  document.querySelector(".checkout-subtotal").textContent = formatPrice(cartTotal());
}

function updateCartSize(id, currentSize, newSize) {
  if (currentSize === newSize) return;
  const item = cart.find(entry => entry.id === id && entry.size === currentSize);
  const product = findProduct(id);
  if (!item || !product || !productSizes(product).includes(newSize)) return;
  const existing = cart.find(entry => entry.id === id && entry.size === newSize);
  if (existing) existing.quantity += item.quantity;
  else item.size = newSize;
  if (existing) cart.splice(cart.indexOf(item), 1);
  saveCart();
  renderCart();
  renderCheckoutItems();
}

function setCartOpen(open) {
  cartDrawer.classList.toggle("is-open", open);
  cartDrawer.setAttribute("aria-hidden", String(!open));
  backdrop.hidden = !open;
  document.body.classList.toggle("no-scroll", open);
  if (open) document.querySelector(".drawer-close").focus();
}

function openProduct(id) {
  const product = findProduct(id);
  if (!product) return;
  const detail = document.querySelector(".product-detail");
  const availableSizes = productSizes(product);
  const selectedFilterSizes = [...document.querySelectorAll('input[name="size"]:checked')].map(input => input.value);
  const selectedSize = selectedFilterSizes.find(size => availableSizes.includes(size))
    || (availableSizes.includes("M") ? "M" : availableSizes[0]);
  detail.innerHTML = `
    <div class="product-detail-image"><img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.colour)} ${escapeHtml(product.name)}"></div>
    <div class="product-detail-copy">
      <p class="eyebrow">${escapeHtml(product.badge)}</p><h2>${escapeHtml(product.name)}<br><em>${escapeHtml(product.colour)}</em></h2>
      <p class="detail-price">${formatPrice(product.price)}</p>
      <p class="detail-description">An everyday House of Lords essential. Soft, easy to style, and finished with our signature crown emblem. Designed for a relaxed, unisex fit.</p>
      <span class="detail-option-label">SELECT SIZE <span class="selected-size-label">· ${escapeHtml(selectedSize)}</span></span>
      <div class="size-options" role="group" aria-label="Select a size">${availableSizes.map(size => `<button type="button" data-size-option="${escapeHtml(size)}" aria-pressed="${size === selectedSize}">${escapeHtml(size)}</button>`).join("")}</div>
      <button type="button" class="size-guide">Size guide</button>
      <button type="button" class="button button-red detail-add" data-add-product="${escapeHtml(product.id)}">Add to bag — ${formatPrice(product.price)}</button>
    </div>`;
  productDialog.showModal();
}

function orderText(formData) {
  const lines = cart.map(item => {
    const product = findProduct(item.id);
    return `• ${item.quantity} × ${product.name} (${product.colour}, size ${item.size}) — ${formatPrice(product.price * item.quantity)}`;
  });
  return `Hello ${storeSettings.business_name}, I'd like to place an order:\n\n${lines.join("\n")}\n\nSubtotal: ${formatPrice(cartTotal())}\n\nName: ${formData.get("name")}\nPhone: ${formData.get("phone")}\nDelivery area: ${formData.get("location")}\n\nPlease confirm delivery and payment details.`;
}

function applyStoreSettings(settings) {
  storeSettings = settings;
  document.title = `${settings.business_name} — Create. Express. Entertain.`;
  document.querySelectorAll("[data-store-location]").forEach(element => {
    element.textContent = settings.location;
  });
  document.querySelectorAll("[data-store-business]").forEach(element => {
    element.textContent = settings.business_name.toUpperCase();
  });
  document.querySelectorAll("[data-store-delivery-note]").forEach(element => {
    element.textContent = settings.delivery_note;
  });
  document.querySelectorAll("[data-store-whatsapp]").forEach(anchor => {
    const text = new URL(anchor.href).searchParams.get("text") || `Hello ${settings.business_name}, I'd like to make an enquiry.`;
    anchor.href = `https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent(text)}`;
  });

  const instagramUrl = settings.instagram_url ? new URL(settings.instagram_url) : null;
  if (instagramUrl && (
    instagramUrl.protocol !== "https:" ||
    !["instagram.com", "www.instagram.com"].includes(instagramUrl.hostname)
  )) {
    throw new Error("The Instagram profile URL must be a secure Instagram link.");
  }
  document.querySelectorAll("[data-store-instagram]").forEach(anchor => {
    anchor.hidden = !instagramUrl;
    if (!instagramUrl) return;
    anchor.href = instagramUrl.href;
    if (anchor.closest(".contact-details")) {
      const username = instagramUrl.pathname.split("/").filter(Boolean).pop();
      anchor.textContent = username ? `@${username} ↗` : "Instagram ↗";
    }
  });

  const emailLink = document.querySelector("[data-store-email]");
  const emailLabel = document.querySelector("[data-store-email-label]");
  if (emailLink && emailLabel) {
    emailLink.hidden = !settings.contact_email;
    emailLabel.hidden = !settings.contact_email;
    if (settings.contact_email) {
      emailLink.href = `mailto:${settings.contact_email}`;
      emailLink.textContent = settings.contact_email;
    }
  }
}

document.querySelector("#year").textContent = new Date().getFullYear();
if (grid && searchTerm) document.querySelector("#site-search").value = searchTerm;
initializeGallery();
renderProducts();
renderCart();
window.HOLStore.loadSettings().then(applyStoreSettings).catch(error => {
  console.error("Could not load store settings.", error);
});
if (window.HOLStore.configurationError) {
  showToast(`${window.HOLStore.configurationError} Orders will not sync to Supabase.`);
}
if (window.HOLStore.isSupabaseConfigured()) {
  window.HOLStore.loadProducts().then(loadedProducts => {
    products = loadedProducts;
    cart = loadCart();
    renderProducts();
    renderCart();
  }).catch(error => {
    console.error("Could not load products from Supabase.", error);
    showToast("Could not load the Supabase catalogue. Showing the preview catalogue.");
  });
  if (campaignGrid) {
    window.HOLStore.loadGalleryItems().then(renderGalleryItems).catch(error => {
      console.error("Could not load gallery media.", error);
      showToast("Could not load additional gallery media.");
    });
  }
}

document.querySelector(".menu-toggle").addEventListener("click", event => {
  const menu = document.querySelector(".menu-panel");
  const open = menu.hidden;
  menu.hidden = !open;
  event.currentTarget.setAttribute("aria-expanded", String(open));
});
document.querySelector(".menu-close").addEventListener("click", () => {
  document.querySelector(".menu-panel").hidden = true;
  document.querySelector(".menu-toggle").setAttribute("aria-expanded", "false");
});
document.querySelectorAll(".menu-panel a").forEach(link => link.addEventListener("click", () => {
  document.querySelector(".menu-panel").hidden = true;
  document.querySelector(".menu-toggle").setAttribute("aria-expanded", "false");
}));
document.querySelector(".cart-toggle").addEventListener("click", () => setCartOpen(true));
document.querySelector(".drawer-close").addEventListener("click", () => setCartOpen(false));
backdrop.addEventListener("click", () => setCartOpen(false));
document.querySelector("[data-close-cart]").addEventListener("click", () => setCartOpen(false));
document.querySelector(".checkout-button").addEventListener("click", () => {
  setCartOpen(false);
  renderCheckoutItems();
  checkoutDialog.showModal();
});
document.querySelector(".checkout-close").addEventListener("click", () => checkoutDialog.close());
document.querySelector(".dialog-close").addEventListener("click", () => productDialog.close());
if (campaignGrid && galleryDialog) {
  campaignGrid.addEventListener("click", event => {
    const card = event.target.closest("[data-gallery-index]");
    if (card) openGallery(Number(card.dataset.galleryIndex));
  });
  campaignGrid.addEventListener("keydown", event => {
    if (!["Enter", " "].includes(event.key)) return;
    const card = event.target.closest("[data-gallery-index]");
    if (!card) return;
    event.preventDefault();
    openGallery(Number(card.dataset.galleryIndex));
  });
  document.querySelector(".gallery-close").addEventListener("click", closeGallery);
  document.querySelector(".gallery-previous").addEventListener("click", () => showGalleryItem(currentGalleryIndex - 1));
  document.querySelector(".gallery-next").addEventListener("click", () => showGalleryItem(currentGalleryIndex + 1));
  galleryDialog.addEventListener("click", event => {
    if (event.target === galleryDialog) closeGallery();
  });
  galleryDialog.addEventListener("close", () => {
    galleryViewerMedia.innerHTML = "";
    document.body.classList.remove("gallery-open");
  });
}

if (grid) grid.addEventListener("click", event => {
  const quickAdd = event.target.closest("[data-quick-add]");
  if (quickAdd) {
    event.stopPropagation();
    const product = findProduct(quickAdd.dataset.quickAdd);
    const productSizeList = product ? productSizes(product) : [];
    const selectedFilterSizes = [...document.querySelectorAll('input[name="size"]:checked')].map(input => input.value);
    const selectedSize = selectedFilterSizes.filter(size => productSizeList.includes(size));
    if (selectedSize.length === 1) addToCart(quickAdd.dataset.quickAdd, selectedSize[0]);
    else openProduct(quickAdd.dataset.quickAdd);
    return;
  }
  const card = event.target.closest("[data-open-product]");
  if (card) openProduct(card.dataset.openProduct);
});
document.querySelector(".product-detail").addEventListener("click", event => {
  const option = event.target.closest("[data-size-option]");
  if (option) {
    document.querySelectorAll("[data-size-option]").forEach(button => button.setAttribute("aria-pressed", String(button === option)));
    document.querySelector(".selected-size-label").textContent = `· ${option.dataset.sizeOption}`;
  }
  if (event.target.closest(".size-guide")) {
    showToast("For the best fit, message us your usual size and we'll help.");
  }
  const addButton = event.target.closest("[data-add-product]");
  if (addButton) {
    const selected = document.querySelector('[data-size-option][aria-pressed="true"]');
    if (selected) {
      addToCart(addButton.dataset.addProduct, selected.dataset.sizeOption);
      productDialog.close();
    }
  }
});
document.querySelector(".cart-items").addEventListener("click", event => {
  const button = event.target.closest("[data-quantity]");
  if (!button) return;
  const item = cart.find(entry => entry.id === button.dataset.id && entry.size === button.dataset.size);
  if (!item) return;
  item.quantity += Number(button.dataset.quantity);
  if (item.quantity <= 0) cart.splice(cart.indexOf(item), 1);
  saveCart();
  renderCart();
});
document.querySelector(".checkout-items").addEventListener("change", event => {
  const select = event.target.closest("[data-checkout-size]");
  if (select) updateCartSize(select.dataset.id, select.dataset.size, select.value);
});

if (grid) {
  document.querySelectorAll(".collection-tab").forEach(button => button.addEventListener("click", () => {
    activeCollection = button.dataset.collection;
    document.querySelectorAll(".collection-tab").forEach(tab => {
      const active = tab === button;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-pressed", String(active));
    });
    renderProducts();
  }));
  document.querySelector("#sort-products").addEventListener("change", renderProducts);
  document.querySelectorAll('.filter-panel input').forEach(input => input.addEventListener("change", renderProducts));
  document.querySelector(".filter-trigger").addEventListener("click", event => {
    const panel = document.querySelector(".filter-panel");
    panel.hidden = !panel.hidden;
    event.currentTarget.setAttribute("aria-expanded", String(!panel.hidden));
  });
  document.querySelector(".clear-filters").addEventListener("click", () => {
    document.querySelectorAll('.filter-panel input').forEach(input => { input.checked = false; });
    renderProducts();
  });
}
document.querySelector(".search-toggle").addEventListener("click", () => {
  const search = document.querySelector(".search-bar");
  search.hidden = !search.hidden;
  if (!search.hidden) document.querySelector("#site-search").focus();
});
document.querySelector("[data-close-search]").addEventListener("click", () => {
  document.querySelector(".search-bar").hidden = true;
  document.querySelector("#site-search").value = "";
  searchTerm = "";
  renderProducts();
});
document.querySelector("#site-search").addEventListener("input", event => {
  searchTerm = event.target.value.trim().toLowerCase();
  renderProducts();
});

document.querySelector(".search-bar").addEventListener("submit", event => {
  event.preventDefault();
  searchTerm = document.querySelector("#site-search").value.trim().toLowerCase();
  if (grid) renderProducts();
  else window.location.href = `shop.html?q=${encodeURIComponent(searchTerm)}`;
});

const contactForm = document.querySelector("#contact-form");
if (contactForm) contactForm.addEventListener("submit", event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const message = `Hello ${storeSettings.business_name}, my name is ${data.get("name")}.\n\n${data.get("message")}\n\nYou can reach me at: ${data.get("contact")}`;
  window.open(`https://wa.me/${storeSettings.whatsapp_number}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
});
document.querySelector("#checkout-form").addEventListener("submit", event => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const order = {
    id: `HOL-${Date.now()}`,
    createdAt: new Date().toISOString(),
    customer: { name: data.get("name"), phone: data.get("phone"), location: data.get("location") },
    items: cart.map(item => {
      const product = findProduct(item.id);
      return { id: product.id, name: product.name, colour: product.colour, size: item.size, quantity: item.quantity, price: product.price };
    }),
    total: cartTotal(),
    status: "new"
  };
  window.HOLStore.saveOrder(order).then(() => {
    showToast(window.HOLStore.isSupabaseConfigured() ? "Order recorded in Supabase." : "Order saved in this browser.");
  }).catch(error => {
    console.error("Could not save this order in the admin portal.", error);
    showToast("Order tracking could not be saved. WhatsApp will still open.");
  });
  window.open(`https://wa.me/${storeSettings.whatsapp_number}?text=${encodeURIComponent(orderText(data))}`, "_blank", "noopener,noreferrer");
});

window.addEventListener("storage", event => {
  if (event.key !== "hol-products" || window.HOLStore.isSupabaseConfigured()) return;
  products = window.HOLStore.getProducts();
  for (let index = cart.length - 1; index >= 0; index--) {
    const product = findProduct(cart[index].id);
    if (!product || !productSizes(product).includes(cart[index].size)) cart.splice(index, 1);
  }
  saveCart();
  renderProducts();
  renderCart();
});

document.addEventListener("keydown", event => {
  if (galleryDialog?.open && event.key === "ArrowLeft") {
    event.preventDefault();
    showGalleryItem(currentGalleryIndex - 1);
  }
  if (galleryDialog?.open && event.key === "ArrowRight") {
    event.preventDefault();
    showGalleryItem(currentGalleryIndex + 1);
  }
  if (event.key === "Escape") {
    setCartOpen(false);
    document.querySelector(".menu-panel").hidden = true;
    document.querySelector(".menu-toggle").setAttribute("aria-expanded", "false");
  }
});
