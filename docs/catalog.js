(() => {
  const sizes = ["S", "M", "L", "XL"];
  const defaultStoreSettings = Object.freeze({
    id: "store",
    business_name: "House of Lords",
    location: "Lagos, Nigeria",
    whatsapp_number: "2349135639950",
    contact_email: "",
    instagram_url: "https://www.instagram.com/houseoflords.ng/",
    delivery_note: "Delivery fees are confirmed with you based on your location before payment."
  });
  const createDefaultProducts = () => [
    { id: "house-tank-black", name: "House Tank", colour: "Black", category: "men", price: 16000, image: "assets/product-1.jpg", badge: "THE FIRST DROP", sizes: [...sizes] },
    { id: "house-tank-white", name: "House Tank", colour: "White", category: "women", price: 16000, image: "assets/product-2.jpg", badge: "THE FIRST DROP", sizes: [...sizes] },
    { id: "crown-tank-black", name: "Crown Tank", colour: "Black", category: "women", price: 16000, image: "assets/product-1.jpg", badge: "COMMUNITY FAVOURITE", sizes: [...sizes] },
    { id: "crown-tank-white", name: "Crown Tank", colour: "White", category: "men", price: 16000, image: "assets/product-2.jpg", badge: "COMMUNITY FAVOURITE", sizes: [...sizes] }
  ];

  function readList(key, fallback, description) {
    try {
      const saved = localStorage.getItem(key);
      if (saved === null) return fallback();
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed)) throw new TypeError(`${description} must be a list.`);
      return parsed;
    } catch (error) {
      console.warn(`Could not restore ${description}.`, error);
      return fallback();
    }
  }

  const config = window.HOL_SUPABASE_CONFIG || {};
  const configStarted = Boolean(config.url || config.anonKey);
  let client = null;
  let configurationError = "";
  if (configStarted) {
    if (!config.url || !config.anonKey) {
      configurationError = "Add both the Supabase project URL and public anon key in supabase-config.js.";
    } else if (!window.supabase || typeof window.supabase.createClient !== "function") {
      configurationError = "The Supabase client library did not load. Check the internet connection and reload.";
    } else {
      try {
        client = window.supabase.createClient(config.url, config.anonKey);
      } catch (error) {
        configurationError = "The Supabase configuration is invalid.";
        console.error(configurationError, error);
      }
    }
  }

  function saveLocalProducts(products) {
    localStorage.setItem("hol-products", JSON.stringify(products));
  }

  function saveLocalOrders(orders) {
    localStorage.setItem("hol-orders", JSON.stringify(orders));
  }

  function orderRetentionCutoff() {
    const cutoff = new Date();
    const day = cutoff.getDate();
    cutoff.setDate(1);
    cutoff.setMonth(cutoff.getMonth() - 4);
    const lastDay = new Date(cutoff.getFullYear(), cutoff.getMonth() + 1, 0).getDate();
    cutoff.setDate(Math.min(day, lastDay));
    return cutoff;
  }

  function isWithinOrderRetention(order, cutoff) {
    const created = new Date(order.createdAt || order.created_at);
    return Number.isNaN(created.getTime()) || created >= cutoff;
  }

  function readLocalSettings() {
    try {
      const saved = localStorage.getItem("hol-settings");
      if (saved === null) return { ...defaultStoreSettings };
      const parsed = JSON.parse(saved);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new TypeError("Store settings must be an object.");
      }
      return { ...defaultStoreSettings, ...parsed };
    } catch (error) {
      console.warn("Could not restore store settings.", error);
      return { ...defaultStoreSettings };
    }
  }

  window.HOLStore = Object.freeze({
    sizes: Object.freeze(sizes),
    client,
    isSupabaseConfigured: () => Boolean(client),
    configurationError,
    getSettings: readLocalSettings,
    async loadSettings() {
      if (!client) return readLocalSettings();
      const { data, error } = await client.from("store_settings")
        .select("id,business_name,location,whatsapp_number,contact_email,instagram_url,delivery_note")
        .eq("id", "store")
        .single();
      if (error) throw error;
      return data;
    },
    async saveSettings(settings) {
      if (!client) {
        localStorage.setItem("hol-settings", JSON.stringify(settings));
        return;
      }
      const { error } = await client.from("store_settings").upsert({
        id: "store",
        business_name: settings.business_name,
        location: settings.location,
        whatsapp_number: settings.whatsapp_number,
        contact_email: settings.contact_email,
        instagram_url: settings.instagram_url,
        delivery_note: settings.delivery_note
      });
      if (error) throw error;
    },
    getProducts: () => readList("hol-products", createDefaultProducts, "the product catalogue"),
    async loadProducts() {
      if (!client) return this.getProducts();
      const { data, error } = await client.from("products")
        .select("id,name,colour,category,price,image,badge,sizes,active")
        .eq("active", true)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
    async saveProduct(product) {
      if (!client) {
        const products = this.getProducts();
        const nextProducts = products.some(entry => entry.id === product.id)
          ? products.map(entry => entry.id === product.id ? product : entry)
          : [...products, product];
        saveLocalProducts(nextProducts);
        return;
      }
      const { error } = await client.from("products").upsert({
        id: product.id,
        name: product.name,
        colour: product.colour,
        category: product.category,
        price: product.price,
        image: product.image,
        badge: product.badge,
        sizes: product.sizes,
        active: true
      });
      if (error) throw error;
    },
    async uploadProductImage(file) {
      if (!client) throw new Error("Connect Supabase before uploading product images.");
      const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
      const extension = extensions[file.type];
      if (!extension) throw new Error("Choose a JPG, PNG, or WebP image.");
      if (file.size > 5 * 1024 * 1024) throw new Error("Product images must be 5 MB or smaller.");

      const fileId = typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const path = `products/${fileId}.${extension}`;
      const { data, error } = await client.storage.from("product-images").upload(path, file, {
        cacheControl: "3600",
        contentType: file.type,
        upsert: false
      });
      if (error) throw error;
      return client.storage.from("product-images").getPublicUrl(data.path).data.publicUrl;
    },
    async loadGalleryItems() {
      if (!client) return [];
      const { data, error } = await client.from("gallery_items")
        .select("id,path,caption,media_type,created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      const bucket = client.storage.from("gallery-media");
      return data.map(item => ({
        ...item,
        url: bucket.getPublicUrl(item.path).data.publicUrl
      }));
    },
    async uploadGalleryMedia(file, caption) {
      if (!client) throw new Error("Connect Supabase before uploading gallery media.");
      const extensions = {
        "image/jpeg": "jpg",
        "image/png": "png",
        "image/webp": "webp",
        "video/mp4": "mp4",
        "video/webm": "webm"
      };
      const extension = extensions[file.type];
      if (!extension) throw new Error("Choose a JPG, PNG, WebP, MP4, or WebM file.");
      const isVideo = file.type.startsWith("video/");
      const maxSize = (isVideo ? 10 : 5) * 1024 * 1024;
      if (file.size > maxSize) {
        throw new Error(`${isVideo ? "Videos" : "Photos"} must be ${isVideo ? "10" : "5"} MB or smaller.`);
      }
      const cleanCaption = String(caption).trim();
      if (!cleanCaption || cleanCaption.length > 100) {
        throw new Error("Enter a gallery caption between 1 and 100 characters.");
      }

      const fileId = typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const path = `gallery/${fileId}.${extension}`;
      const bucket = client.storage.from("gallery-media");
      const { data: uploaded, error: uploadError } = await bucket.upload(path, file, {
        cacheControl: "3600",
        contentType: file.type,
        upsert: false
      });
      if (uploadError) throw uploadError;

      const { data, error } = await client.from("gallery_items")
        .insert({ path: uploaded.path, caption: cleanCaption, media_type: isVideo ? "video" : "image" })
        .select("id,path,caption,media_type,created_at")
        .single();
      if (error) {
        const { error: cleanupError } = await bucket.remove([uploaded.path]);
        if (cleanupError) console.error("Could not clean up the uploaded gallery file.", cleanupError);
        throw error;
      }
      return { ...data, url: bucket.getPublicUrl(data.path).data.publicUrl };
    },
    async deleteGalleryItem(item) {
      if (!client) throw new Error("Connect Supabase before removing gallery media.");
      const { error } = await client.from("gallery_items").delete().eq("id", item.id);
      if (error) throw error;
      const { error: storageError } = await client.storage.from("gallery-media").remove([item.path]);
      if (storageError) throw new Error(`Gallery item removed, but its storage file could not be deleted: ${storageError.message}`);
    },
    async deleteProduct(id) {
      if (!client) {
        saveLocalProducts(this.getProducts().filter(product => product.id !== id));
        return;
      }
      const { error } = await client.from("products").delete().eq("id", id);
      if (error) throw error;
    },
    getOrders: () => readList("hol-orders", () => [], "saved orders"),
    async loadOrders() {
      const cutoff = orderRetentionCutoff();
      if (!client) return this.getOrders().filter(order => isWithinOrderRetention(order, cutoff));
      const { data, error } = await client.from("orders")
        .select("id,created_at,customer,items,total,status")
        .gte("created_at", cutoff.toISOString())
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data.map(order => ({ ...order, createdAt: order.created_at }));
    },
    async saveOrder(order) {
      if (!client) {
        const orders = this.getOrders();
        orders.unshift(order);
        saveLocalOrders(orders);
        return;
      }
      const { error } = await client.rpc("create_checkout_order", {
        p_customer: order.customer,
        p_items: order.items.map(item => ({ id: item.id, size: item.size, quantity: item.quantity }))
      });
      if (error) throw error;
    },
    async updateOrderStatus(id, status) {
      if (!client) {
        const orders = this.getOrders();
        const order = orders.find(entry => entry.id === id);
        if (!order) throw new Error("Order no longer exists.");
        order.status = status;
        saveLocalOrders(orders);
        return;
      }
      const { error } = await client.from("orders").update({ status }).eq("id", id);
      if (error) throw error;
    },
    async deleteOrder(id) {
      if (!client) {
        const orders = this.getOrders();
        const index = orders.findIndex(entry => entry.id === id);
        if (index === -1) throw new Error("Order no longer exists.");
        orders.splice(index, 1);
        saveLocalOrders(orders);
        return;
      }
      const { error } = await client.from("orders").delete().eq("id", id);
      if (error) throw error;
    }
  });
})();
