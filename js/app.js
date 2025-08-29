/* js/app.js - full app logic for pages */
const App = (function(){
  const DATA_URL = 'data/products.json';
  let products = [];
  const CART_KEY = 'groceease_cart_v1';
  const ORDERS_KEY = 'groceease_orders_v1';
  const COUPON_MAP = { 'WELCOME10':10, 'SNACK5':5 }; // coupon -> percent

  // small selectors
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));

  // ---------- utility ----------
  async function loadProducts(){
    if(products.length) return products;
    try{
      const res = await fetch(DATA_URL);
      products = await res.json();
      return products;
    }catch(e){
      console.error('Error loading products.json', e);
      products = [];
      return products;
    }
  }

  function getCart(){ try{ return JSON.parse(localStorage.getItem(CART_KEY) || '{}'); }catch(e){ return {}; } }
  function saveCart(cart){ localStorage.setItem(CART_KEY, JSON.stringify(cart)); updateCartCount(); }
  function clearCart(){ localStorage.removeItem(CART_KEY); updateCartCount(); }

  function addToCart(id, qty=1){
    const cart = getCart();
    cart[id] = (cart[id] || 0) + qty;
    saveCart(cart);
  }
  function removeFromCart(id){
    const cart = getCart();
    delete cart[id];
    saveCart(cart);
  }

  function updateCartCount(){
    const cart = getCart();
    const count = Object.values(cart).reduce((s,v)=>s+v,0);
    $$('#cart-count').forEach(el => el.textContent = count);
  }

  // ---------- carousel ----------
  function initCarousel(){
    const carousel = $('#carousel');
    if(!carousel) return;
    const slides = carousel.children.length;
    let idx = 0;
    function show(i){ carousel.style.transform = `translateX(-${i*100}%)`; }
    const next = $('#next'), prev = $('#prev');
    let timer = setInterval(()=>{ idx = (idx+1)%slides; show(idx); }, 3500);
    next?.addEventListener('click', ()=>{ idx = (idx+1)%slides; show(idx); resetTimer(); });
    prev?.addEventListener('click', ()=>{ idx = (idx-1+slides)%slides; show(idx); resetTimer(); });
    function resetTimer(){ clearInterval(timer); timer = setInterval(()=>{ idx = (idx+1)%slides; show(idx); }, 3500); }
  }

  // ---------- mobile menu ----------
  function initMobileMenu(){
    const menuBtn = $('#menuBtn') || $('#menuBtn2');
    const mobileMenu = $('#mobileMenu');
    if(!menuBtn || !mobileMenu) return;
    menuBtn.addEventListener('click', ()=>{
      mobileMenu.classList.toggle('hidden');
    });
  }

  // ---------- render helpers ----------
  function productCard(p){
    const div = document.createElement('div');
    div.className = 'bg-white dark:bg-gray-800 rounded-2xl p-4 shadow hover:shadow-lg transition flex flex-col';
    div.innerHTML = `
      <div class="flex-1 flex flex-col justify-between">
        <div class="text-6xl mb-3 text-center">${p.icon||'🛒'}</div>
        <div>
          <h3 class="font-semibold text-lg">${p.name}</h3>
          <p class="text-sm text-gray-500 dark:text-gray-300 my-2">${p.description||''}</p>
          <div class="text-green-600 font-bold">₹${p.price.toFixed(2)}</div>
        </div>
      </div>
      <div class="mt-4 flex gap-3">
        <button class="add-btn flex-1 bg-green-600 text-white py-2 rounded-md font-semibold" data-id="${p.id}">Add to Cart</button>
        <a href="product.html?id=${p.id}" class="flex-1 border border-gray-200 dark:border-gray-700 py-2 rounded-md text-center">View</a>
      </div>
    `;
    return div;
  }

  // delegate add buttons
  function delegateAddButtons(){
    document.body.removeEventListener('click', addHandler);
    document.body.addEventListener('click', addHandler);
  }
  function addHandler(e){
    if(e.target.matches('.add-btn')){
      const id = e.target.dataset.id;
      addToCart(String(id), 1);
      e.target.textContent = 'Added';
      setTimeout(()=> e.target.textContent = 'Add to Cart', 700);
      updateCartCount();
    }
  }

  // ---------- pages ----------
  async function initHome(){
    initCarousel();
    initMobileMenu();
    await loadProducts();
    const featured = products.slice(0,8);
    const grid = $('#featured-grid');
    if(!grid) return;
    grid.innerHTML = '';
    featured.forEach(p => grid.appendChild(productCard(p)));
    delegateAddButtons();
    updateCartCount();
  }

  async function initProductsPage(){
    initMobileMenu();
    await loadProducts();
    const grid = $('#product-list');
    const catSelect = $('#category-select');
    const searchInput = $('#search-input');
    const sortSelect = $('#sort-select');
    const resultsCount = $('#results-count');

    // populate categories
    const cats = Array.from(new Set(products.map(x=>x.category))).sort();
    cats.forEach(c=>{
      const opt = document.createElement('option');
      opt.value = c; opt.textContent = c;
      catSelect.appendChild(opt);
    });

    function render(arr){
      grid.innerHTML = '';
      if(!arr.length){ grid.innerHTML = '<p class="text-gray-600">No products found.</p>'; resultsCount.textContent='0 items'; return; }
      arr.forEach(p => grid.appendChild(productCard(p)));
      resultsCount.textContent = `${arr.length} items`;
      delegateAddButtons();
    }

    // initial render with optional query params
    const params = new URLSearchParams(location.search);
    const qParam = params.get('q') || '';
    const catParam = params.get('cat') || '';
    if(qParam) searchInput.value = qParam;
    if(catParam) catSelect.value = catParam;
    render(products);

    // events
    $('#search-input')?.addEventListener('keydown', (e)=>{ if(e.key==='Enter') $('#search-input').dispatchEvent(new Event('input')); });
    $('#search-input')?.addEventListener('input', ()=> applyFilters());
    $('#search-btn')?.addEventListener('click', applyFilters);
    $('#sort-select')?.addEventListener('change', applyFilters);
    $('#category-select')?.addEventListener('change', applyFilters);
    $('#clear-filters')?.addEventListener('click', ()=>{ $('#search-input').value=''; $('#category-select').value=''; $('#sort-select').value=''; render(products); });

    function applyFilters(){
      let q = (searchInput.value||'').toLowerCase().trim();
      let cat = (catSelect.value||'').trim();
      let arr = products.filter(p=>{
        const matchQ = !q || p.name.toLowerCase().includes(q) || (p.description||'').toLowerCase().includes(q);
        const matchC = !cat || p.category === cat;
        return matchQ && matchC;
      });
      const sort = sortSelect.value;
      if(sort==='price-asc') arr.sort((a,b)=>a.price-b.price);
      if(sort==='price-desc') arr.sort((a,b)=>b.price-a.price);
      render(arr);
    }

    updateCartCount();
  }

  async function initProductDetailPage(){
    initMobileMenu();
    await loadProducts();
    const params = new URLSearchParams(location.search);
    const id = parseInt(params.get('id'));
    const p = products.find(x=>x.id===id);
    const container = $('#product-detail');
    if(!container){ return; }
    if(!p){ container.innerHTML = '<p>Product not found.</p>'; return; }
    container.innerHTML = `
      <div class="md:flex gap-6 items-start">
        <div class="md:w-1/2 text-center">
          <div class="text-9xl mb-4">${p.icon||'🛒'}</div>
        </div>
        <div class="md:w-1/2">
          <h2 class="text-2xl font-bold">${p.name}</h2>
          <p class="text-gray-600 dark:text-gray-300 mt-2">${p.description||''}</p>
          <div class="text-green-600 font-bold text-xl mt-4">₹${p.price.toFixed(2)}</div>
          <div class="mt-6 flex gap-3">
            <input id="qty" type="number" value="1" min="1" class="w-24 p-2 rounded-md border"/>
            <button id="add-to-cart" class="bg-green-600 text-white px-4 py-2 rounded-md font-semibold">Add to cart</button>
            <a href="cart.html" class="px-4 py-2 border rounded-md">Go to cart</a>
          </div>
        </div>
      </div>
    `;
    $('#add-to-cart')?.addEventListener('click', ()=>{
      const qty = parseInt($('#qty').value) || 1;
      addToCart(String(p.id), qty);
      alert('Added to cart');
      updateCartCount();
    });
  }

  async function initCartPage(){
    initMobileMenu();
    await loadProducts();
    const cartDiv = $('#cart-items');
    const cart = getCart();
    cartDiv.innerHTML = '';
    const ids = Object.keys(cart);
    if(!ids.length){ cartDiv.innerHTML = '<p>Your cart is empty. <a href="products.html" class="text-green-600">Shop now</a></p>'; $('#cart-summary').innerHTML=''; updateCartCount(); return; }
    let subtotal = 0;
    ids.forEach(id=>{
      const p = products.find(x=>String(x.id)===String(id));
      if(!p) return;
      const qty = cart[id];
      const line = p.price * qty;
      subtotal += line;
      const div = document.createElement('div');
      div.className = 'flex items-center justify-between gap-4 p-3 border rounded-md';
      div.innerHTML = `
        <div class="flex items-center gap-4">
          <div class="text-6xl">${p.icon||'🛒'}</div>
          <div>
            <div class="font-semibold">${p.name}</div>
            <div class="text-sm text-gray-600">₹${p.price.toFixed(2)} × ${qty}</div>
          </div>
        </div>
        <div class="flex flex-col items-end gap-2">
          <div class="font-bold">₹${line.toFixed(2)}</div>
          <div class="flex gap-2">
            <button class="px-3 py-1 bg-red-500 text-white rounded-md remove-btn" data-id="${id}">Remove</button>
          </div>
        </div>
      `;
      cartDiv.appendChild(div);
    });

    const delivery = subtotal >= 199 ? 0 : 30; // delivery charges
    const tax = +(subtotal * 0.05).toFixed(2);
    const total = +(subtotal + delivery + tax).toFixed(2);

    $('#cart-summary').innerHTML = `
      <div class="text-right font-bold">Subtotal: ₹${subtotal.toFixed(2)}
        <div class="text-sm font-normal text-gray-600">Delivery: ₹${delivery.toFixed(2)} | Tax (5%): ₹${tax.toFixed(2)}</div>
        <div class="mt-3"><strong>Payable: ₹${total.toFixed(2)}</strong></div>
        <div class="mt-4">
          <a href="checkout.html" class="bg-green-600 text-white px-4 py-2 rounded-md">Checkout</a>
          <button id="clear-cart" class="ml-3 px-3 py-2 bg-red-500 text-white rounded-md">Clear</button>
        </div>
      </div>
    `;

    $$('.remove-btn').forEach(b=> b.addEventListener('click', (e)=>{ removeFromCart(e.target.dataset.id); initCartPage(); }));
    $('#clear-cart')?.addEventListener('click', ()=>{ if(confirm('Clear cart?')){ clearCart(); initCartPage(); } });

    updateCartCount();
  }

  async function initCheckoutPage(){
    initMobileMenu();
    await loadProducts();
    const cart = getCart();
    const ids = Object.keys(cart);
    const summary = $('#checkout-summary');
    if(!ids.length){ summary.innerHTML = '<p>Cart empty. <a href="products.html">Shop now</a></p>'; return; }
    let subtotal=0; let html = '<ul class="list-disc pl-5">';
    ids.forEach(id=>{
      const p = products.find(x=>String(x.id)===String(id));
      if(!p) return;
      const qty = cart[id];
      const line = p.price * qty; subtotal += line;
      html += `<li>${p.name} x ${qty} — ₹${line.toFixed(2)}</li>`;
    });
    html += '</ul>';
    const delivery = subtotal >= 199 ? 0 : 30;
    const tax = +(subtotal * 0.05).toFixed(2);
    const payable = +(subtotal + delivery + tax).toFixed(2);

    summary.innerHTML = `${html}<p class="mt-3">Subtotal: ₹${subtotal.toFixed(2)}</p><p>Delivery: ₹${delivery.toFixed(2)}</p><p>Tax (5%): ₹${tax.toFixed(2)}</p><p class="font-bold">Payable: ₹${payable.toFixed(2)}</p>`;

    // coupon apply
    $('#apply-coupon')?.addEventListener('click', ()=>{
      const code = ($('#coupon').value||'').toUpperCase().trim();
      if(!code){ alert('Enter coupon'); return; }
      const pct = COUPON_MAP[code];
      if(!pct){ alert('Invalid coupon'); return; }
      const discount = +(payable * (pct/100)).toFixed(2);
      const final = +(payable - discount).toFixed(2);
      summary.innerHTML += `<p class="mt-2 text-green-600">Coupon ${code} applied (${pct}% off) — Discount: ₹${discount.toFixed(2)}</p><p class="font-bold">Final Payable: ₹${final.toFixed(2)}</p>`;
      // store coupon in session (simple)
      sessionStorage.setItem('groceease_coupon', JSON.stringify({ code, pct, discount }));
    });

    $('#checkout-form')?.addEventListener('submit', (e)=>{
      e.preventDefault();
      const form = new FormData(e.target);
      // compute final payable (recompute to reflect coupon):
      const coupon = JSON.parse(sessionStorage.getItem('groceease_coupon')||'null');
      let final = payable;
      let discount = 0;
      if(coupon){ discount = +(payable * (coupon.pct/100)).toFixed(2); final = +(payable - discount).toFixed(2); }

      const order = {
        id: 'ORD'+Date.now(),
        name: form.get('name'),
        email: form.get('email'),
        phone: form.get('phone'),
        address: form.get('address'),
        payment: form.get('payment'),
        amount: final.toFixed(2),
        items: cart,
        created: Date.now()
      };
      const orders = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]');
      orders.push(order);
      localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
      clearCart();
      sessionStorage.removeItem('groceease_coupon');
      $('#order-result').innerHTML = `<p class="text-green-600">Order placed! Order ID: ${order.id}. (Demo)</p><p><a href="index.html" class="text-green-600">Continue shopping</a></p>`;
    });

    updateCartCount();
  }

  function initLoginPage(){
    initMobileMenu();
    $('#login-form')?.addEventListener('submit', (e)=>{
      e.preventDefault();
      const fd = new FormData(e.target);
      const u = { username: fd.get('username'), loggedAt: Date.now() };
      localStorage.setItem('groceease_user_v1', JSON.stringify(u));
      alert('Logged in (demo)');
      window.location.href = 'index.html';
    });
  }

  function initSignupPage(){
    initMobileMenu();
    $('#signup-form')?.addEventListener('submit', (e)=>{
      e.preventDefault();
      const fd = new FormData(e.target);
      const u = { username: fd.get('username'), email: fd.get('email') };
      localStorage.setItem('groceease_user_v1', JSON.stringify(u));
      alert('Account created (demo)');
      window.location.href = 'index.html';
    });
  }

  // init runner depending on DOM
  document.addEventListener('DOMContentLoaded', ()=>{
    // run UI helpers
    initMobileMenu();
    initCarousel();

    // decide page inits
    if(document.body.contains($('#featured-grid'))) initHome();
    if(document.body.contains($('#product-list'))) initProductsPage();
    if(document.body.contains($('#product-detail'))) initProductDetailPage();
    if(document.body.contains($('#cart-items'))) initCartPage();
    if(document.body.contains($('#checkout-form'))) initCheckoutPage();
    if(document.body.contains($('#login-form'))) initLoginPage();
    if(document.body.contains($('#signup-form'))) initSignupPage();

    // update cart count everywhere
    updateCartCount();
  });

  // Load Products from JSON
if (document.getElementById("productGrid")) {
  fetch("data/products.json")
    .then(res => res.json())
    .then(products => {
      let grid = document.getElementById("productGrid");
      products.forEach(p => {
        grid.innerHTML += `
          <div class="bg-white p-4 rounded-lg shadow hover:shadow-lg transition">
            <img src="${p.image}" alt="${p.name}" class="w-full h-40 object-cover rounded">
            <h3 class="text-lg font-bold mt-2">${p.name}</h3>
            <p class="text-gray-600">${p.description}</p>
            <p class="text-green-700 font-bold mt-1">₹${p.price}</p>
            <button onclick="addToCart(${p.id})"
              class="mt-2 bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700">
              Add to Cart
            </button>
          </div>`;
      });
    });
}

// Cart Management
let cart = JSON.parse(localStorage.getItem("cart")) || [];

function addToCart(id) {
  fetch("data/products.json")
    .then(res => res.json())
    .then(products => {
      let product = products.find(p => p.id === id);
      let item = cart.find(c => c.id === id);
      if (item) {
        item.qty++;
      } else {
        cart.push({ ...product, qty: 1 });
      }
      localStorage.setItem("cart", JSON.stringify(cart));
      alert("Added to cart!");
    });
}

// Render Cart
if (document.getElementById("cartItems")) {
  let cartDiv = document.getElementById("cartItems");
  let subtotal = 0;
  cart.forEach(item => {
    subtotal += item.price * item.qty;
    cartDiv.innerHTML += `
      <div class="flex justify-between items-center bg-white p-4 rounded shadow">
        <div>
          <h3 class="font-bold">${item.name}</h3>
          <p>₹${item.price} x ${item.qty}</p>
        </div>
        <span class="font-bold">₹${item.price * item.qty}</span>
      </div>`;
  });
  let tax = subtotal * 0.05;
  let total = subtotal + tax;
  document.getElementById("subtotal").innerText = "₹" + subtotal;
  document.getElementById("tax").innerText = "₹" + tax.toFixed(2);
  document.getElementById("total").innerText = "₹" + total.toFixed(2);
}


  // expose limited API for console testing
  return {
    initHome, initProductsPage, initProductDetailPage, initCartPage, initCheckoutPage,
    initLoginPage, initSignupPage, updateCartCount, addToCartId: addToCart
  };
})();
