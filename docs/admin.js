const store = window.HOLStore;
let products = [];
let orders = [];
let galleryItems = [];
const productDialog = document.querySelector("#product-dialog");
const productForm = document.querySelector("#product-form");
const galleryForm = document.querySelector("#gallery-form");
const productList = document.querySelector("#admin-product-list");
const galleryList = document.querySelector("#admin-gallery-list");
const orderList = document.querySelector("#admin-order-list");
const customerList = document.querySelector("#admin-customer-list");
const settingsForm = document.querySelector("#admin-settings-form");
const productFeedback = document.querySelector("#product-feedback");
const galleryFeedback = document.querySelector("#gallery-feedback");
const orderFeedback = document.querySelector("#order-feedback");
const adminWorkspace = document.querySelector("#admin-workspace");
const adminLogin = document.querySelector("#admin-login");
const passwordRecovery = document.querySelector("#admin-password-recovery");
const loginError = document.querySelector("#admin-login-error");
const orderStatuses = ["new", "contacted", "confirmed", "fulfilled", "cancelled"];
const formatPrice = amount => `₦${Number(amount).toLocaleString("en-NG")}`;
let passwordRecoveryMode = false;
let storeSettings = store.getSettings();
let currentProductImage = "";
let imagePreviewObjectUrl = null;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function renderProducts() {
  document.querySelector("#product-count").textContent = products.length;
  if (!products.length) {
    productList.innerHTML = '<p class="admin-empty">No products yet. Add a product to get started.</p>';
    return;
  }
  productList.innerHTML = products.map(product => `
    <article class="admin-product-row">
      <img class="admin-product-image" src="${escapeHtml(product.image)}" alt="">
      <div class="admin-product-copy">
        <h3>${escapeHtml(product.name)} · ${escapeHtml(product.colour)}</h3>
        <p>${formatPrice(product.price)} · ${escapeHtml(product.category)} · ${escapeHtml(product.badge)}</p>
        <p>Sizes: ${escapeHtml(Array.isArray(product.sizes) ? product.sizes.join(", ") : store.sizes.join(", "))}</p>
      </div>
      <div class="admin-product-actions">
        <button type="button" data-edit-product="${escapeHtml(product.id)}">Edit</button>
        <button type="button" class="admin-delete" data-delete-product="${escapeHtml(product.id)}">Remove</button>
      </div>
    </article>`).join("");
}

function renderGalleryItems() {
    if (!galleryItems.length) {
      galleryList.innerHTML = '<p class="admin-empty">No extra gallery media yet. Upload a photo or short video.</p>';
      return;
    }
    galleryList.innerHTML = galleryItems.map(item => `
      <article class="admin-gallery-card">
        <div class="admin-gallery-preview">
          ${item.media_type === "video"
            ? `<video src="${escapeHtml(item.url)}" muted playsinline preload="metadata"></video>`
            : `<img src="${escapeHtml(item.url)}" alt="">`}
        </div>
        <div class="admin-gallery-copy"><b>${escapeHtml(item.caption)}</b><small>${item.media_type === "video" ? "Video" : "Photo"}</small></div>
        <button type="button" class="admin-delete" data-delete-gallery="${escapeHtml(item.id)}">Remove</button>
      </article>`).join("");
}

function renderOrderActions(orderId) {
    const id = escapeHtml(orderId);
    return `<div class="admin-order-actions">
      <button type="button" data-order-action="approve" data-order-id="${id}">Approve</button>
      <button type="button" data-order-action="decline" data-order-id="${id}">Decline</button>
      <button type="button" class="admin-delete" data-order-action="delete" data-order-id="${id}">Delete</button>
    </div>`;
}

function renderOrders() {
  const newOrders = orders.filter(order => order.status === "new").length;
  document.querySelector("#new-order-count").textContent = newOrders;
  document.querySelector("#orders-tab-count").textContent = orders.length;
  if (!orders.length) {
    orderList.innerHTML = '<p class="admin-empty">No checkout enquiries yet.</p>';
    return;
  }

  orderList.innerHTML = orders.map(order => {
    const customer = order.customer || {};
    const items = Array.isArray(order.items) ? order.items : [];
    const created = new Date(order.createdAt || order.created_at);
    const dateLabel = Number.isNaN(created.getTime()) ? "Date unavailable" : created.toLocaleString();
    const status = orderStatuses.includes(order.status) ? order.status : "new";
    return `
      <article class="admin-order-card">
        <div class="admin-order-header">
          <div><p class="admin-order-id">${escapeHtml(order.id)}</p><span class="admin-order-date">${escapeHtml(dateLabel)}</span></div>
          <span class="admin-note">${items.length} ${items.length === 1 ? "item" : "items"}</span>
        </div>
        <p class="admin-order-customer"><b>${escapeHtml(customer.name || "Name not provided")}</b><br>${escapeHtml(customer.phone || "Contact not provided")} · ${escapeHtml(customer.location || "Area not provided")}</p>
        <ul class="admin-order-items">${items.map(item => `<li>${escapeHtml(item.quantity)} × ${escapeHtml(item.name)} (${escapeHtml(item.colour)}, size ${escapeHtml(item.size)}) — ${formatPrice(Number(item.price) * Number(item.quantity))}</li>`).join("")}</ul>
        <div class="admin-order-footer">
          <div class="admin-order-total"><span>ORDER TOTAL</span><b>${formatPrice(order.total)}</b></div>
          <label class="admin-order-status">Status
            <select data-order-status="${escapeHtml(order.id)}" aria-label="Status for order ${escapeHtml(order.id)}">
              ${orderStatuses.map(option => `<option value="${option}" ${status === option ? "selected" : ""}>${option[0].toUpperCase()}${option.slice(1)}</option>`).join("")}
            </select>
          </label>
          ${renderOrderActions(order.id)}
        </div>
      </article>`;
  }).join("");
}

function orderDate(order) {
  const date = new Date(order.createdAt || order.created_at);
  return Number.isNaN(date.getTime()) ? null : date;
}

function renderDashboard() {
  const completedOrders = orders.filter(order => ["confirmed", "fulfilled"].includes(order.status));
  const revenue = completedOrders.reduce((total, order) => total + Number(order.total || 0), 0);
  const newOrders = orders.filter(order => order.status === "new").length;
  document.querySelector("#dashboard-sales-count").textContent = completedOrders.length;
  document.querySelector("#dashboard-revenue").textContent = formatPrice(revenue);
  document.querySelector("#dashboard-order-count").textContent = orders.length;
  document.querySelector("#dashboard-new-orders").textContent = newOrders;

  const recentOrders = [...orders].sort((a, b) => (orderDate(b)?.getTime() || 0) - (orderDate(a)?.getTime() || 0)).slice(0, 5);
  document.querySelector("#dashboard-recent-orders").innerHTML = recentOrders.length
    ? recentOrders.map(order => {
      const customer = order.customer || {};
      const created = orderDate(order);
      const status = orderStatuses.includes(order.status) ? order.status : "new";
      return `<div class="admin-dashboard-row">
        <div><b>${escapeHtml(customer.name || "Name not provided")}</b><small>${escapeHtml(created ? created.toLocaleDateString() : "Date unavailable")} · ${escapeHtml(status)}</small></div>
        <span>${formatPrice(order.total)}</span>
        ${renderOrderActions(order.id)}
      </div>`;
    }).join("")
    : '<p class="admin-empty">No orders to show yet.</p>';

  document.querySelector("#dashboard-status-breakdown").innerHTML = orderStatuses.map(status => {
    const count = orders.filter(order => order.status === status).length;
    return `<div class="admin-status-row"><span>${status[0].toUpperCase()}${status.slice(1)}</span><span>${count}</span></div>`;
  }).join("");
}

function renderCustomers() {
  const customers = new Map();
  orders.forEach(order => {
    const details = order.customer || {};
    const phone = String(details.phone || "").trim();
    let phoneKey = phone.replace(/\D/g, "");
    if (phoneKey.startsWith("0")) phoneKey = `234${phoneKey.slice(1)}`;
    const key = phoneKey || `${phone.toLowerCase()}-${String(details.name || "unknown").toLowerCase()}-${String(details.location || "").toLowerCase()}`;
    if (!customers.has(key)) {
      customers.set(key, { name: details.name, phone, location: details.location, orders: [] });
    }
    customers.get(key).orders.push(order);
  });

  const entries = [...customers.values()].sort((a, b) => {
    const latestA = Math.max(...a.orders.map(order => orderDate(order)?.getTime() || 0));
    const latestB = Math.max(...b.orders.map(order => orderDate(order)?.getTime() || 0));
    return latestB - latestA;
  });
  if (!entries.length) {
    customerList.innerHTML = '<p class="admin-empty">Customers will appear here after their first order.</p>';
    return;
  }

  customerList.innerHTML = entries.map(customer => {
    const customerOrders = [...customer.orders].sort((a, b) => (orderDate(b)?.getTime() || 0) - (orderDate(a)?.getTime() || 0));
    const completedValue = customerOrders
      .filter(order => ["confirmed", "fulfilled"].includes(order.status))
      .reduce((total, order) => total + Number(order.total || 0), 0);
    const latestCustomer = customerOrders[0].customer || {};
    const name = customer.name || latestCustomer.name || "Name not provided";
    const phone = customer.phone || latestCustomer.phone || "Contact not provided";
    const location = customer.location || latestCustomer.location || "Area not provided";
    return `<article class="admin-customer-card">
      <div class="admin-customer-header">
        <div><h3>${escapeHtml(name)}</h3><p>${escapeHtml(phone)} · ${escapeHtml(location)}</p></div>
        <p class="admin-customer-meta">${customerOrders.length} ${customerOrders.length === 1 ? "order" : "orders"}<br>Confirmed value: ${formatPrice(completedValue)}</p>
      </div>
      <details>
        <summary>View order history (${customerOrders.length})</summary>
        <ul class="admin-customer-history">${customerOrders.map(order => {
          const created = orderDate(order);
          const status = orderStatuses.includes(order.status) ? order.status : "new";
          return `<li><span><b>${escapeHtml(order.id)}</b> · ${escapeHtml(created ? created.toLocaleString() : "Date unavailable")} · ${escapeHtml(status)}</span><b>${formatPrice(order.total)}</b></li>`;
        }).join("")}</ul>
      </details>
    </article>`;
  }).join("");
}

async function handleOrderAction(action, orderId, button) {
  const order = orders.find(entry => entry.id === orderId);
  if (!order) return;
  if (action === "delete" && !window.confirm(`Permanently delete order ${order.id}?`)) return;

  button.disabled = true;
  try {
    if (action === "delete") {
      await store.deleteOrder(order.id);
      orders = orders.filter(entry => entry.id !== order.id);
      orderFeedback.textContent = "Order deleted.";
    } else {
      const status = action === "approve" ? "confirmed" : "cancelled";
      await store.updateOrderStatus(order.id, status);
      order.status = status;
      orderFeedback.textContent = action === "approve" ? "Order approved." : "Order declined.";
    }
    renderOrders();
    renderDashboard();
    renderCustomers();
  } catch (error) {
    console.error(`Could not ${action} the order.`, error);
    orderFeedback.textContent = error.message || `Could not ${action} the order. Check Supabase permissions and try again.`;
    button.disabled = false;
  }
}

function renderSettings(settings) {
  settingsForm.elements.business_name.value = settings.business_name || "";
  settingsForm.elements.location.value = settings.location || "";
  settingsForm.elements.whatsapp_number.value = settings.whatsapp_number || "";
  settingsForm.elements.contact_email.value = settings.contact_email || "";
  settingsForm.elements.instagram_url.value = settings.instagram_url || "";
  settingsForm.elements.delivery_note.value = settings.delivery_note || "";
}

function showProductDialog(product) {
  productForm.reset();
  if (imagePreviewObjectUrl) URL.revokeObjectURL(imagePreviewObjectUrl);
  imagePreviewObjectUrl = null;
  document.querySelector("#product-form-error").textContent = "";
  productForm.elements.id.value = product ? product.id : "";
  productForm.elements.name.value = product ? product.name : "";
  productForm.elements.colour.value = product ? product.colour : "Black";
  productForm.elements.category.value = product ? product.category : "men";
  productForm.elements.price.value = product ? product.price : "";
  currentProductImage = product ? product.image : "";
  const imagePreview = document.querySelector("#product-image-preview");
  const imagePreviewImage = document.querySelector("#product-image-preview-img");
  imagePreview.hidden = !currentProductImage;
  if (currentProductImage) imagePreviewImage.src = currentProductImage;
  else imagePreviewImage.removeAttribute("src");
  document.querySelector("#product-image-preview-label").textContent = currentProductImage ? "Current image" : "";
  productForm.elements.badge.value = product ? product.badge : "THE FIRST DROP";
  const availableSizes = product && Array.isArray(product.sizes) ? product.sizes : store.sizes;
  productForm.querySelectorAll('input[name="sizes"]').forEach(input => {
    input.checked = availableSizes.includes(input.value);
  });
  document.querySelector("#product-dialog-title").textContent = product ? "Edit product" : "Add a product";
  productDialog.showModal();
  productForm.elements.name.focus();
}

function showLogin(message = "") {
  adminWorkspace.hidden = true;
  passwordRecovery.hidden = true;
  document.querySelector("#admin-connection").hidden = true;
  document.querySelector(".admin-stats").hidden = true;
  adminLogin.hidden = false;
  document.querySelector("#admin-login-setup-note").hidden = true;
  document.querySelectorAll("#admin-login-form input, #admin-login-form button[type='submit'], #admin-reset-password").forEach(input => {
    input.disabled = false;
  });
  loginError.textContent = message;
}

function showPasswordRecovery() {
  passwordRecoveryMode = true;
  adminWorkspace.hidden = true;
  adminLogin.hidden = true;
  passwordRecovery.hidden = false;
  document.querySelector("#admin-connection").hidden = true;
  document.querySelector(".admin-stats").hidden = true;
}

function showSetupRequired(message) {
  adminWorkspace.hidden = true;
  passwordRecovery.hidden = true;
  document.querySelector(".admin-stats").hidden = true;
  document.querySelector("#admin-connection-message").textContent = message;
  document.querySelector("#admin-connection").hidden = false;
  adminLogin.hidden = false;
  document.querySelector("#admin-login-setup-note").hidden = false;
  document.querySelectorAll("#admin-login-form input, #admin-login-form button[type='submit'], #admin-reset-password").forEach(input => {
    input.disabled = true;
  });
  loginError.textContent = "";
}

async function loadWorkspace(user) {
  try {
    const [loadedProducts, loadedOrders, loadedSettings, loadedGalleryItems] = await Promise.all([
      store.loadProducts(),
      store.loadOrders(),
      store.loadSettings(),
      store.loadGalleryItems()
    ]);
    products = loadedProducts;
    orders = loadedOrders;
    galleryItems = loadedGalleryItems;
    storeSettings = loadedSettings;
    document.querySelector("#admin-mode-message").textContent = `Connected to Supabase as ${user.email}.`;
    document.querySelector("#admin-sign-out").hidden = false;
    document.querySelector("#admin-login-sign-out").hidden = true;
    document.querySelector(".admin-stats").hidden = false;
    document.querySelector("#orders-storage-note").textContent = "Orders are stored in Supabase.";
    adminLogin.hidden = true;
    document.querySelector("#admin-connection").hidden = true;
    adminWorkspace.hidden = false;
    document.querySelector("#admin-load-error").textContent = "";
    renderProducts();
    renderGalleryItems();
    renderOrders();
    renderDashboard();
    renderCustomers();
    renderSettings(storeSettings);
    return true;
  } catch (error) {
    console.error("Could not load Supabase store data.", error);
    document.querySelector("#admin-login-sign-out").hidden = false;
    showLogin(`Could not load store data: ${error.message || "check the Supabase setup."} Run the latest supabase-schema.sql and confirm this user's UUID is in public.admin_users.`);
    return false;
  }
}

async function startAdmin() {
  if (!store.client) {
    if (store.configurationError) showSetupRequired(store.configurationError);
    else showSetupRequired("Supabase is not configured. Add your project URL and public anon key to supabase-config.js to enable secure sign-in.");
    return;
  }

  store.client.auth.onAuthStateChange(event => {
    if (event === "PASSWORD_RECOVERY") showPasswordRecovery();
  });

  document.querySelector(".admin-stats").hidden = true;
  try {
    const { data, error } = await store.client.auth.getSession();
    if (error) throw error;
    if (data.session && !passwordRecoveryMode) await loadWorkspace(data.session.user);
    else if (!passwordRecoveryMode) showLogin();
  } catch (error) {
    console.error("Could not check the Supabase session.", error);
    showLogin("Could not check your Supabase session. Reload the page and try again.");
  }
}

document.querySelectorAll("[data-admin-tab]").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll("[data-admin-tab]").forEach(tab => {
    const active = tab === button;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll(".admin-panel").forEach(panel => {
    panel.hidden = panel.id !== button.dataset.adminTab;
  });
  if (button.dataset.adminTab === "dashboard-panel") renderDashboard();
}));

settingsForm.addEventListener("submit", async event => {
  event.preventDefault();
  const formData = new FormData(settingsForm);
  const error = document.querySelector("#settings-feedback");
  error.textContent = "";
  const rawPhone = String(formData.get("whatsapp_number")).replace(/\D/g, "");
  const whatsappNumber = rawPhone.startsWith("0") ? `234${rawPhone.slice(1)}` : rawPhone;
  if (whatsappNumber.length < 7 || whatsappNumber.length > 15) {
    error.textContent = "Enter a valid WhatsApp number with its country code.";
    return;
  }

  const instagramUrl = String(formData.get("instagram_url")).trim();
  if (instagramUrl) {
    try {
      const parsedUrl = new URL(instagramUrl);
      if (parsedUrl.protocol !== "https:" || !["instagram.com", "www.instagram.com"].includes(parsedUrl.hostname)) {
        throw new Error("Enter a secure Instagram profile URL.");
      }
    } catch (urlError) {
      error.textContent = urlError.message || "Enter a valid secure Instagram profile URL.";
      return;
    }
  }

  const settings = {
    id: "store",
    business_name: String(formData.get("business_name")).trim(),
    location: String(formData.get("location")).trim(),
    whatsapp_number: whatsappNumber,
    contact_email: String(formData.get("contact_email")).trim(),
    instagram_url: instagramUrl,
    delivery_note: String(formData.get("delivery_note")).trim()
  };
  const button = settingsForm.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Saving settings...";
  try {
    await store.saveSettings(settings);
    storeSettings = settings;
    renderSettings(storeSettings);
    error.textContent = "Settings saved.";
  } catch (saveError) {
    console.error("Could not save store settings.", saveError);
    error.textContent = saveError.message || "Could not save settings. Check Supabase permissions and try again.";
  } finally {
    button.disabled = false;
    button.textContent = "Save settings";
  }
});

document.querySelector("#add-product").addEventListener("click", () => showProductDialog(null));
document.querySelector(".admin-dialog-close").addEventListener("click", () => productDialog.close());
document.querySelector("#cancel-product").addEventListener("click", () => productDialog.close());
productDialog.addEventListener("close", () => {
  if (imagePreviewObjectUrl) URL.revokeObjectURL(imagePreviewObjectUrl);
  imagePreviewObjectUrl = null;
});
productForm.elements.image.addEventListener("change", event => {
  const file = event.currentTarget.files[0];
  if (imagePreviewObjectUrl) URL.revokeObjectURL(imagePreviewObjectUrl);
  imagePreviewObjectUrl = file ? URL.createObjectURL(file) : null;
  const previewUrl = imagePreviewObjectUrl || currentProductImage;
  const preview = document.querySelector("#product-image-preview");
  const previewImage = document.querySelector("#product-image-preview-img");
  preview.hidden = !previewUrl;
  if (previewUrl) previewImage.src = previewUrl;
  else previewImage.removeAttribute("src");
  document.querySelector("#product-image-preview-label").textContent = file
    ? file.name
    : currentProductImage ? "Current image" : "";
});
productDialog.addEventListener("click", event => {
  if (event.target === productDialog) productDialog.close();
});

productForm.addEventListener("submit", async event => {
  event.preventDefault();
  const formData = new FormData(productForm);
  const selectedSizes = formData.getAll("sizes");
  const imageFile = formData.get("image");
  const hasNewImage = imageFile instanceof File && imageFile.size > 0;
  const error = document.querySelector("#product-form-error");
  if (!selectedSizes.length) {
    error.textContent = "Select at least one available size.";
    return;
  }
  if (!hasNewImage && !currentProductImage) {
    error.textContent = "Choose a product image to upload.";
    return;
  }
  if (hasNewImage && !["image/jpeg", "image/png", "image/webp"].includes(imageFile.type)) {
    error.textContent = "Choose a JPG, PNG, or WebP image.";
    return;
  }
  if (hasNewImage && imageFile.size > 5 * 1024 * 1024) {
    error.textContent = "Product images must be 5 MB or smaller.";
    return;
  }

  const id = formData.get("id") || `product-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const product = {
    id,
    name: String(formData.get("name")).trim(),
    colour: formData.get("colour"),
    category: formData.get("category"),
    price: Number(formData.get("price")),
    image: currentProductImage,
    badge: String(formData.get("badge")).trim() || "THE FIRST DROP",
    sizes: selectedSizes.filter(size => store.sizes.includes(size)),
    active: true
  };
  if (!Number.isSafeInteger(product.price) || product.price < 1 || !product.name) {
    error.textContent = "Enter a product name and a valid whole-number price.";
    return;
  }

  const submitButton = productForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = hasNewImage ? "Uploading image..." : "Saving product...";
  try {
    if (hasNewImage) product.image = await store.uploadProductImage(imageFile);
    await store.saveProduct(product);
    products = await store.loadProducts();
    renderProducts();
    renderDashboard();
    productFeedback.textContent = "Product saved to Supabase.";
    productDialog.close();
  } catch (saveError) {
    console.error("Could not save the product.", saveError);
    error.textContent = saveError.message || "Could not save this product. Check Supabase permissions and try again.";
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Save product";
  }
});

galleryForm.addEventListener("submit", async event => {
  event.preventDefault();
  galleryFeedback.textContent = "";
  const file = galleryForm.elements.file.files[0];
  if (!file) {
    galleryFeedback.textContent = "Choose a photo or video to upload.";
    return;
  }
  const submitButton = galleryForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = "Uploading media...";
  try {
    const item = await store.uploadGalleryMedia(file, galleryForm.elements.caption.value);
    galleryItems.unshift(item);
    renderGalleryItems();
    galleryForm.reset();
    galleryFeedback.textContent = "Gallery media uploaded.";
  } catch (error) {
    console.error("Could not upload gallery media.", error);
    galleryFeedback.textContent = error.message || "Could not upload gallery media. Check the Supabase setup and try again.";
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Upload to gallery";
  }
});

galleryList.addEventListener("click", async event => {
  const button = event.target.closest("[data-delete-gallery]");
  if (!button) return;
  const item = galleryItems.find(entry => entry.id === button.dataset.deleteGallery);
  if (!item || !window.confirm(`Remove "${item.caption}" from the gallery?`)) return;
  button.disabled = true;
  try {
    await store.deleteGalleryItem(item);
    galleryItems = galleryItems.filter(entry => entry.id !== item.id);
    renderGalleryItems();
    galleryFeedback.textContent = "Gallery media removed.";
  } catch (error) {
    console.error("Could not remove gallery media.", error);
    galleryFeedback.textContent = error.message || "Could not remove gallery media. Check Supabase permissions and try again.";
    try {
      galleryItems = await store.loadGalleryItems();
      renderGalleryItems();
    } catch (refreshError) {
      console.error("Could not refresh the gallery after a failed removal.", refreshError);
    }
  }
});

productList.addEventListener("click", async event => {
  const editButton = event.target.closest("[data-edit-product]");
  if (editButton) {
    const product = products.find(entry => entry.id === editButton.dataset.editProduct);
    if (product) showProductDialog(product);
    return;
  }
  const deleteButton = event.target.closest("[data-delete-product]");
  if (!deleteButton) return;
  const product = products.find(entry => entry.id === deleteButton.dataset.deleteProduct);
  if (!product || !window.confirm(`Remove ${product.name} from the catalogue?`)) return;
  try {
    await store.deleteProduct(product.id);
    products = await store.loadProducts();
    renderProducts();
    renderDashboard();
    productFeedback.textContent = "Product removed from Supabase.";
  } catch (error) {
    console.error("Could not remove the product.", error);
    productFeedback.textContent = "Could not remove this product. Check Supabase permissions and try again.";
  }
});

orderList.addEventListener("change", async event => {
  const select = event.target.closest("[data-order-status]");
  if (!select) return;
  const order = orders.find(entry => entry.id === select.dataset.orderStatus);
  if (!order) return;
  const previousStatus = order.status;
  select.disabled = true;
  try {
    await store.updateOrderStatus(order.id, select.value);
    order.status = select.value;
    orderFeedback.textContent = "Order status updated in Supabase.";
    renderOrders();
    renderDashboard();
    renderCustomers();
  } catch (error) {
    select.value = previousStatus;
    console.error("Could not save the order status.", error);
    orderFeedback.textContent = "Could not save the order status. Check Supabase permissions and try again.";
  } finally {
    select.disabled = false;
  }
});

function onOrderAction(event) {
  const button = event.target.closest("[data-order-action]");
  if (button) handleOrderAction(button.dataset.orderAction, button.dataset.orderId, button);
}

orderList.addEventListener("click", onOrderAction);
document.querySelector("#dashboard-recent-orders").addEventListener("click", onOrderAction);

document.querySelector("#admin-login-form").addEventListener("submit", async event => {
  event.preventDefault();
  loginError.textContent = "";
  const formData = new FormData(event.currentTarget);
  const button = event.currentTarget.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const { data, error } = await store.client.auth.signInWithPassword({
      email: formData.get("email"),
      password: formData.get("password")
    });
    if (error) throw error;
    await loadWorkspace(data.session.user);
  } catch (error) {
    console.error("Could not sign in to Supabase.", error);
    loginError.textContent = error.message || "Sign-in failed. Check your credentials and try again.";
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#admin-reset-password").addEventListener("click", async event => {
  const emailInput = document.querySelector("#admin-email");
  if (!emailInput.reportValidity()) return;

  const button = event.currentTarget;
  button.disabled = true;
  loginError.textContent = "";
  try {
    const { error } = await store.client.auth.resetPasswordForEmail(emailInput.value, {
      redirectTo: `${window.location.origin}${window.location.pathname}`
    });
    if (error) throw error;
    loginError.textContent = "If an admin account exists for this email, a password reset link will be sent.";
  } catch (error) {
    console.error("Could not request an admin password reset.", error);
    loginError.textContent = error.message || "Could not send a password reset link. Please try again.";
  } finally {
    button.disabled = false;
  }
});

document.querySelector("#admin-password-recovery-form").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const passwordInput = form.elements.password;
  const confirmationInput = form.elements["password-confirmation"];
  const recoveryError = document.querySelector("#admin-password-recovery-error");
  recoveryError.textContent = "";
  confirmationInput.setCustomValidity(
    passwordInput.value === confirmationInput.value ? "" : "Passwords do not match."
  );
  if (!form.reportValidity()) return;

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const { error } = await store.client.auth.updateUser({ password: passwordInput.value });
    if (error) throw error;
    passwordRecoveryMode = false;
    form.reset();
    showLogin("Password updated. Sign in with your new password.");
    const { error: signOutError } = await store.client.auth.signOut();
    if (signOutError) {
      console.error("Could not sign out after updating the admin password.", signOutError);
      document.querySelector("#admin-login-sign-out").hidden = false;
      loginError.textContent = "Password updated, but automatic sign-out failed. Sign out, then log in with your new password.";
    }
  } catch (error) {
    console.error("Could not update the admin password.", error);
    recoveryError.textContent = error.message || "Could not update your password. Request a new reset link and try again.";
  } finally {
    button.disabled = false;
  }
});

async function signOutAdmin() {
  try {
    const { error } = await store.client.auth.signOut();
    if (error) throw error;
  } catch (error) {
    console.error("Could not sign out of Supabase.", error);
    document.querySelector("#admin-load-error").textContent = "Could not sign out. Please try again.";
    return;
  }
  products = [];
  orders = [];
  renderProducts();
  renderOrders();
  document.querySelector("#admin-sign-out").hidden = true;
  document.querySelector("#admin-login-sign-out").hidden = true;
  showLogin();
}

document.querySelector("#admin-sign-out").addEventListener("click", signOutAdmin);
document.querySelector("#admin-login-sign-out").addEventListener("click", signOutAdmin);

startAdmin();
