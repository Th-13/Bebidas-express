(() => {
  const tokenKey = 'bebida-express-token';
  const demoDataKey = 'bebida-express-demo-v1';
  const apiBase = (document.querySelector('meta[name="api-base"]')?.content || '').replace(/\/$/, '');
  const categories = [
    { id: 'todas', label: 'Todas' },
    { id: 'cervejas', label: 'Cervejas' },
    { id: 'destilados', label: 'Destilados' },
    { id: 'vinhos', label: 'Vinhos' },
    { id: 'sem_alcool', label: 'Sem álcool' },
    { id: 'outros', label: 'Outros' },
  ];
  const statusLabels = {
    recebido: 'Recebido',
    em_preparacao: 'Em preparação',
    saiu_para_entrega: 'Saiu para entrega',
    entregue: 'Entregue',
    cancelado: 'Cancelado',
  };
  const state = {
    mode: 'api',
    user: null,
    stores: [],
    cart: new Map(),
    orders: [],
    merchantProducts: [],
    selectedCategory: 'todas',
    search: '',
    demoStore: null,
  };

  const $ = (selector) => document.querySelector(selector);
  const authView = $('#auth-view');
  const dashboard = $('#dashboard');
  const customerView = $('#customer-view');
  const merchantView = $('#merchant-view');
  const messageBar = $('#app-message');
  let messageTimer;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function showMessage(message, kind = 'error') {
    window.clearTimeout(messageTimer);
    messageBar.textContent = message;
    messageBar.dataset.kind = kind;
    messageBar.hidden = false;
    messageTimer = window.setTimeout(() => {
      messageBar.hidden = true;
    }, 6500);
  }

  function setModeBanner() {
    const banner = $('#mode-banner');
    if (state.mode === 'demo') {
      banner.textContent = 'Demonstração local: catálogo e pedidos são fictícios e não são enviados nem persistidos no servidor.';
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }
  }

  function getToken() {
    try {
      return localStorage.getItem(tokenKey);
    } catch {
      showMessage('O navegador bloqueou o armazenamento seguro da sessão. Verifique as permissões do site.');
      return null;
    }
  }

  async function apiRequest(path, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set('Accept', 'application/json');
    if (options.body !== undefined) headers.set('Content-Type', 'application/json');
    const token = getToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);

    let response;
    try {
      response = await fetch(`${apiBase}${path}`, { ...options, headers });
    } catch {
      throw new Error('Não foi possível acessar a API. Confira se o servidor está ativo ou use a demonstração.');
    }

    let payload = {};
    try {
      payload = await response.json();
    } catch {
      if (response.ok) throw new Error('A API retornou uma resposta inválida.');
    }
    if (!response.ok) throw new Error(payload.error || 'Não foi possível concluir a solicitação.');
    return payload;
  }

  function formatCurrency(value) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value) || 0);
  }

  function formatDistance(value) {
    const distance = Number(value);
    if (!Number.isFinite(distance)) return '';
    return distance < 1 ? `${Math.max(1, Math.round(distance * 1000))} m` : `${distance.toFixed(1)} km`;
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Agora';
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(date);
  }

  function resetViews() {
    authView.hidden = true;
    dashboard.hidden = true;
    customerView.hidden = true;
    merchantView.hidden = true;
  }

  function showAuth() {
    resetViews();
    authView.hidden = false;
  }

  function showDashboard() {
    resetViews();
    dashboard.hidden = false;
    const isMerchant = state.user.tipo_usuario === 'lojista';
    customerView.hidden = isMerchant;
    merchantView.hidden = !isMerchant;
    $('#dashboard-title').innerHTML = `Olá, <em>${escapeMarkup(state.user.nome.split(' ')[0])}.</em>`;
    $('#dashboard-eyebrow').innerHTML = `<span class="eyebrow-line"></span> ${isMerchant ? 'PAINEL DO LOJISTA' : 'SEU ESPAÇO'}`;
    setModeBanner();
    if (isMerchant) {
      void refreshMerchantData();
    } else {
      renderCategoryFilters();
      renderCart();
      renderOrders();
      if (state.mode === 'demo') {
        state.demoStore = state.demoStore || loadDemoStore();
        state.stores = [state.demoStore];
        state.orders = state.demoStore.orders.filter((order) => order.cliente_id === state.user.id);
        setDemoLocation();
        renderStores();
        renderOrders();
      }
    }
  }

  function escapeMarkup(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[character]);
  }

  function configureAuthForm() {
    const creatingAccount = !$('#name-field').hidden;
    const isMerchant = $('#role').value === 'lojista';
    $('#store-fields').hidden = !(creatingAccount && isMerchant);
    for (const id of ['store-name', 'store-address', 'store-latitude', 'store-longitude']) {
      $(`#${id}`).required = creatingAccount && isMerchant;
    }
    $('#name').required = creatingAccount;
    $('#password').autocomplete = creatingAccount ? 'new-password' : 'current-password';
    $('#password-hint').hidden = !creatingAccount;
    $('#auth-title').textContent = creatingAccount ? 'Crie sua conta.' : 'Boas-vindas.';
    $('#auth-subtitle').textContent = creatingAccount
      ? 'Leva só um minuto para começar.'
      : 'Entre para continuar seu pedido.';
    $('#auth-submit').firstChild.textContent = creatingAccount ? 'Criar minha conta ' : 'Entrar na minha conta ';
    $('#switch-copy').textContent = creatingAccount ? 'Já tem uma conta?' : 'Ainda não tem uma conta?';
    $('#switch-auth').textContent = creatingAccount ? 'Entrar' : 'Criar conta';
  }

  function setSession(user, mode, token) {
    if (mode === 'api') {
      try {
        localStorage.setItem(tokenKey, token);
      } catch {
        throw new Error('O navegador não permitiu guardar a sessão. Ative o armazenamento local para entrar.');
      }
    }
    state.mode = mode;
    state.user = user;
    state.stores = [];
    state.cart.clear();
    state.orders = [];
    state.merchantProducts = [];
    if (mode === 'demo') {
      state.demoStore = state.demoStore || loadDemoStore();
      state.stores = [state.demoStore];
      state.merchantProducts = state.demoStore.produtos;
      state.orders = state.user.tipo_usuario === 'lojista'
        ? state.demoStore.orders
        : state.demoStore.orders.filter((order) => order.cliente_id === state.user.id);
    }
    state.selectedCategory = 'todas';
    state.search = '';
    setModeBanner();
    showDashboard();
  }

  function clearSession() {
    try {
      localStorage.removeItem(tokenKey);
    } catch {
      showMessage('Não foi possível limpar a sessão salva neste navegador.');
    }
    state.mode = 'api';
    state.user = null;
    state.stores = [];
    state.orders = [];
    state.cart.clear();
    state.merchantProducts = [];
    state.demoStore = null;
    $('#product-form').reset();
    $('#mode-banner').hidden = true;
    showAuth();
  }

  function makeDemoStore() {
    return {
      id: 'demo-store-01',
      nome_fantasia: 'Adega Estação 27',
      endereco: 'Centro · entrega demonstrativa',
      raio_entrega_km: 10,
      distancia_km: 1.4,
      produtos: [
        { id: 'demo-p-1', nome: 'Pilsen Lager · 6 un.', descricao: 'Leve, refrescante e perfeita para compartilhar.', categoria: 'cervejas', preco: 28.9, estoque: 18, ativo: true },
        { id: 'demo-p-2', nome: 'IPA Serra Alta · 4 un.', descricao: 'Notas cítricas com amargor equilibrado.', categoria: 'cervejas', preco: 36.5, estoque: 12, ativo: true },
        { id: 'demo-p-3', nome: 'Vinho Tinto Reserva', descricao: 'Corpo médio, frutas vermelhas e final macio.', categoria: 'vinhos', preco: 64.9, estoque: 7, ativo: true },
        { id: 'demo-p-4', nome: 'Gin Botânico 750 ml', descricao: 'Aromático, com zimbro e notas de limão.', categoria: 'destilados', preco: 89.9, estoque: 5, ativo: true },
        { id: 'demo-p-5', nome: 'Água Tônica · 4 un.', descricao: 'Clássica, gelada e sem álcool.', categoria: 'sem_alcool', preco: 17.9, estoque: 20, ativo: true },
      ],
      orders: [],
    };
  }

  function loadDemoStore() {
    let saved;
    try {
      saved = localStorage.getItem(demoDataKey);
    } catch {
      showMessage('O navegador bloqueou o armazenamento da demonstração. As alterações não serão compartilhadas entre acessos.');
      return makeDemoStore();
    }

    if (!saved) {
      const store = makeDemoStore();
      saveDemoStore(store);
      return store;
    }

    try {
      const store = JSON.parse(saved);
      if (store?.id !== 'demo-store-01' || !Array.isArray(store.produtos) || !Array.isArray(store.orders)) {
        throw new Error('Os dados salvos da demonstração não são válidos.');
      }
      return store;
    } catch (error) {
      showMessage(error.message || 'Não foi possível ler os dados da demonstração.');
      return makeDemoStore();
    }
  }

  function saveDemoStore() {
    try {
      localStorage.setItem(demoDataKey, JSON.stringify(state.demoStore));
      return true;
    } catch (error) {
      const isFull = error instanceof DOMException && error.name === 'QuotaExceededError';
      showMessage(isFull
        ? 'O armazenamento local está cheio; as alterações desta demonstração não foram salvas.'
        : 'Não foi possível salvar as alterações da demonstração no navegador.');
      return false;
    }
  }

  function startDemo() {
    const role = $('#role').value;
    state.demoStore = loadDemoStore();
    try {
      setSession({
        id: role === 'lojista' ? 'demo-merchant' : 'demo-customer',
        nome: role === 'lojista' ? 'Lojista demonstração' : 'Cliente demonstração',
        email: 'demo@bebidaexpress.local',
        tipo_usuario: role,
      }, 'demo');
      state.stores = [state.demoStore];
      state.orders = state.demoStore.orders;
      state.merchantProducts = state.demoStore.produtos;
    } catch (error) {
      showMessage(error.message);
    }
  }

  function setDemoLocation() {
    $('#customer-latitude').value = '-23.5505';
    $('#customer-longitude').value = '-46.6333';
  }

  function renderCategoryFilters() {
    const container = $('#category-filters');
    container.replaceChildren();
    for (const category of categories) {
      const chip = element('button', 'filter-chip', category.label);
      chip.type = 'button';
      chip.setAttribute('aria-pressed', String(state.selectedCategory === category.id));
      chip.addEventListener('click', () => {
        state.selectedCategory = category.id;
        renderCategoryFilters();
        renderStores();
      });
      container.append(chip);
    }
  }

  function categoryLabel(value) {
    return categories.find((category) => category.id === value)?.label || 'Outros';
  }

  function filteredProducts(store) {
    return (store.produtos || []).filter((product) => {
      const matchesCategory = state.selectedCategory === 'todas' || product.categoria === state.selectedCategory;
      const phrase = state.search.trim().toLocaleLowerCase('pt-BR');
      const matchesSearch = !phrase || `${product.nome} ${product.descricao || ''}`.toLocaleLowerCase('pt-BR').includes(phrase);
      return matchesCategory && matchesSearch && product.ativo !== false && Number(product.estoque) > 0;
    });
  }

  function renderProduct(product, store) {
    const card = element('article', 'product-card');
    const visual = element('div', 'product-visual');
    if (product.imagem_url) {
      const image = element('img');
      image.src = product.imagem_url;
      image.alt = product.nome;
      image.loading = 'lazy';
      image.referrerPolicy = 'no-referrer';
      image.addEventListener('error', () => {
        visual.replaceChildren(element('span', 'bottle-symbol', '◉'));
      }, { once: true });
      visual.append(image);
    } else {
      visual.append(element('span', 'bottle-symbol', '◉'));
    }
    card.append(visual, element('h4', '', product.nome));
    card.append(element('p', '', product.descricao || categoryLabel(product.categoria)));
    const bottom = element('div', 'product-bottom');
    bottom.append(element('strong', '', formatCurrency(product.preco)));
    const addButton = element('button', 'add-button', '+');
    addButton.type = 'button';
    addButton.setAttribute('aria-label', `Adicionar ${product.nome} ao carrinho`);
    addButton.addEventListener('click', () => addToCart(product, store));
    bottom.append(addButton);
    card.append(bottom);
    return card;
  }

  function renderStores() {
    const container = $('#store-list');
    container.replaceChildren();

    const visibleStores = state.stores
      .map((store) => ({ store, products: filteredProducts(store) }))
      .filter(({ products }) => products.length);

    if (visibleStores.length === 0) {
      const title = state.stores.length === 0 ? 'Vamos encontrar sua loja?' : 'Nenhuma bebida por aqui.';
      const detail = state.stores.length === 0
        ? 'Informe sua localização para ver as opções que entregam aí.'
        : 'Tente outra categoria ou ajuste sua busca.';
      const empty = element('div', 'empty-state');
      empty.append(element('span', '', state.stores.length === 0 ? '⌖' : '◌'));
      empty.append(element('h3', '', title), element('p', '', detail));
      container.append(empty);
      return;
    }

    for (const { store, products } of visibleStores) {
      const card = element('article', 'store-card');
      const heading = element('div', 'store-card-head');
      const copy = element('div');
      copy.append(element('h3', '', store.nome_fantasia), element('p', '', store.endereco));
      heading.append(copy, element('span', 'distance-tag', formatDistance(store.distancia_km)));
      const productGrid = element('div', 'product-grid');
      for (const product of products) productGrid.append(renderProduct(product, store));
      card.append(heading, productGrid);
      container.append(card);
    }
  }

  function addToCart(product, store) {
    const firstItem = state.cart.values().next().value;
    if (firstItem && firstItem.storeId !== store.id) {
      const replace = window.confirm('O carrinho aceita produtos de uma loja por vez. Quer limpar o carrinho e começar outro?');
      if (!replace) return;
      state.cart.clear();
    }
    const current = state.cart.get(product.id);
    if (current && current.quantity >= Number(product.estoque)) {
      showMessage('A quantidade no carrinho já atingiu o estoque disponível.');
      return;
    }
    if (current) current.quantity += 1;
    else state.cart.set(product.id, {
      product,
      quantity: 1,
      storeId: store.id,
      storeName: store.nome_fantasia,
    });
    renderCart();
    showMessage(`${product.nome} adicionado ao carrinho.`, 'success');
  }

  function renderCart() {
    const container = $('#cart-items');
    container.replaceChildren();
    let itemCount = 0;
    let total = 0;
    for (const [productId, item] of state.cart) {
      itemCount += item.quantity;
      total += Number(item.product.preco) * item.quantity;
      const row = element('div', 'cart-row');
      const copy = element('div');
      copy.append(element('h4', '', item.product.nome));
      copy.append(element('p', '', formatCurrency(Number(item.product.preco) * item.quantity)));
      const controls = element('div', 'quantity-control');
      const minus = element('button', '', '−');
      minus.type = 'button';
      minus.setAttribute('aria-label', `Remover uma unidade de ${item.product.nome}`);
      minus.addEventListener('click', () => changeCartQuantity(productId, -1));
      const quantity = element('span', '', String(item.quantity));
      const plus = element('button', '', '+');
      plus.type = 'button';
      plus.setAttribute('aria-label', `Adicionar uma unidade de ${item.product.nome}`);
      plus.addEventListener('click', () => changeCartQuantity(productId, 1));
      controls.append(minus, quantity, plus);
      row.append(copy, controls);
      container.append(row);
    }
    if (state.cart.size === 0) container.append(element('div', 'cart-empty', 'Seu carrinho está esperando por algo gelado.'));
    $('#cart-count').textContent = String(itemCount);
    $('#cart-total').textContent = formatCurrency(total);
    $('#checkout-button').disabled = state.cart.size === 0;
    const storeName = state.cart.values().next().value?.storeName;
    $('#cart-store-name').textContent = storeName || 'Escolha uma loja para começar.';
  }

  function changeCartQuantity(productId, delta) {
    const item = state.cart.get(productId);
    if (!item) return;
    if (delta > 0 && item.quantity >= Number(item.product.estoque)) {
      showMessage('A quantidade no carrinho já atingiu o estoque disponível.');
      return;
    }
    item.quantity += delta;
    if (item.quantity <= 0) state.cart.delete(productId);
    renderCart();
  }

  async function searchStores(latitude, longitude) {
    if (state.mode === 'demo') {
      const store = makeDemoStore();
      store.distancia_km = 1.4;
      state.stores = [store];
      state.demoStore = store;
      renderStores();
      return;
    }

    try {
      const query = new URLSearchParams({ lat: String(latitude), lon: String(longitude) });
      const payload = await apiRequest(`/api/cliente/procurar-adegas?${query}`);
      state.stores = payload.lojas || [];
      renderStores();
      showMessage(`${state.stores.length} loja(s) encontrada(s).`, 'success');
    } catch (error) {
      showMessage(error.message);
    }
  }

  async function refreshOrders() {
    if (state.mode === 'demo') {
      renderOrders();
      return;
    }
    try {
      const payload = await apiRequest('/api/cliente/pedidos');
      state.orders = payload.pedidos || [];
      renderOrders();
    } catch (error) {
      showMessage(error.message);
    }
  }

  function renderOrders() {
    const container = $('#customer-orders');
    if (!container) return;
    container.replaceChildren();
    if (!state.orders.length) {
      container.append(element('p', 'empty-inline', 'Seus pedidos confirmados aparecerão aqui.'));
      return;
    }
    for (const order of state.orders) {
      const card = element('article', 'order-card');
      const heading = element('div', 'order-card-head');
      const title = element('div');
      title.append(element('h3', '', order.nome_fantasia || 'Pedido Bebida Express'));
      title.append(element('p', '', formatDate(order.criado_em)));
      heading.append(title, element('span', 'status-tag', statusLabels[order.status] || order.status));
      card.append(heading);
      const items = (order.itens || []).map((item) => `${item.quantidade}× ${item.nome}`).join(' · ');
      card.append(element('div', 'order-items', items || 'Itens do pedido'));
      const foot = element('div', 'order-card-foot');
      foot.append(element('span', '', `Pedido #${String(order.id).slice(0, 8)}`));
      foot.append(element('strong', '', formatCurrency(order.total)));
      card.append(foot);
      if (order.codigo_seguranca && !['entregue', 'cancelado'].includes(order.status)) {
        const code = element('div', 'security-code');
        code.append(element('span', '', 'Código de confirmação da entrega'));
        code.append(element('strong', '', order.codigo_seguranca));
        card.append(code);
      }
      container.append(card);
    }
  }

  async function checkout() {
    if (state.cart.size === 0) return;
    const latitude = Number($('#customer-latitude').value);
    const longitude = Number($('#customer-longitude').value);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      showMessage('Informe sua localização antes de finalizar o pedido.');
      return;
    }
    const items = [...state.cart.entries()].map(([productId, item]) => ({
      productId,
      quantity: item.quantity,
    }));
    const storeId = state.cart.values().next().value.storeId;

    if (state.mode === 'demo') {
      if (!window.confirm('Criar um pedido fictício nesta demonstração? Ele não será enviado a uma loja.')) return;
      for (const item of state.cart.values()) {
        if (item.quantity > Number(item.product.estoque)) {
          showMessage(`Estoque demonstrativo insuficiente para ${item.product.nome}.`);
          return;
        }
      }
      const order = {
        id: `demo-${Date.now()}`,
        status: 'recebido',
        total: [...state.cart.values()].reduce((sum, item) => sum + Number(item.product.preco) * item.quantity, 0).toFixed(2),
        codigo_seguranca: String(Math.floor(Math.random() * 10_000)).padStart(4, '0'),
        criado_em: new Date().toISOString(),
        nome_fantasia: state.cart.values().next().value.storeName,
        itens: [...state.cart.values()].map(({ product, quantity }) => ({
          nome: product.nome,
          quantidade: quantity,
          preco_unitario: product.preco,
        })),
      };
      state.orders.unshift(order);
      state.stores = state.stores.map((store) => ({
        ...store,
        produtos: store.produtos.map((product) => {
          const item = state.cart.get(product.id);
          return item ? { ...product, estoque: product.estoque - item.quantity } : product;
        }),
      }));
      state.cart.clear();
      renderCart();
      renderOrders();
      renderStores();
      showMessage(`Pedido demonstrativo criado. Código de confirmação: ${order.codigo_seguranca}.`, 'success');
      return;
    }

    if (!window.confirm('Confirmar pedido? O estoque será atualizado após a confirmação.')) return;
    try {
      const payload = await apiRequest('/api/cliente/pedido', {
        method: 'POST',
        body: JSON.stringify({ storeId, items, latitude, longitude }),
      });
      state.cart.clear();
      renderCart();
      showMessage(`Pedido confirmado! Seu código de entrega é ${payload.pedido.codigo_seguranca}.`, 'success');
      await refreshOrders();
      const store = state.stores.find((item) => item.id === storeId);
      if (store) store.produtos = store.produtos.map((product) => {
        const ordered = items.find((item) => item.productId === product.id);
        return ordered ? { ...product, estoque: product.estoque - ordered.quantity } : product;
      });
      renderStores();
    } catch (error) {
      showMessage(error.message);
    }
  }

  function renderMerchantProducts() {
    const container = $('#merchant-products');
    container.replaceChildren();
    if (state.merchantProducts.length === 0) {
      container.append(element('p', 'empty-inline', 'Cadastre seu primeiro produto para aparecer na busca.'));
      return;
    }
    for (const product of state.merchantProducts) {
      const row = element('div', 'merchant-product');
      const copy = element('div');
      copy.append(element('h3', '', product.nome));
      copy.append(element('p', '', `${formatCurrency(product.preco)} · ${product.estoque} em estoque · ${product.ativo ? 'Ativo' : 'Pausado'}`));
      const button = element('button', 'button button-quiet', product.ativo ? 'Pausar' : 'Ativar');
      button.type = 'button';
      button.addEventListener('click', () => toggleProduct(product));
      row.append(copy, button);
      container.append(row);
    }
  }

  function renderMerchantOrders() {
    const container = $('#merchant-orders');
    if (!container) return;
    container.replaceChildren();
    if (state.orders.length === 0) {
      container.append(element('p', 'empty-inline', 'Os novos pedidos da loja aparecerão aqui.'));
      return;
    }
    for (const order of state.orders) {
      const card = element('article', 'order-card');
      const header = element('div', 'order-card-head');
      const title = element('div');
      title.append(element('h3', '', order.cliente_nome || 'Cliente'));
      title.append(element('p', '', formatDate(order.criado_em)));
      header.append(title, element('span', 'status-tag', statusLabels[order.status] || order.status));
      card.append(header);
      card.append(element('div', 'order-items', (order.itens || [])
        .map((item) => `${item.quantidade}× ${item.nome}`).join(' · ') || 'Itens do pedido'));
      const foot = element('div', 'order-card-foot');
      foot.append(element('span', '', `Pedido #${String(order.id).slice(0, 8)}`));
      foot.append(element('strong', '', formatCurrency(order.total)));
      card.append(foot);

      const nextStatus = {
        recebido: 'em_preparacao',
        em_preparacao: 'saiu_para_entrega',
        saiu_para_entrega: 'entregue',
      }[order.status];
      if (nextStatus) {
        const controls = element('div', 'order-actions');
        let deliveryCode;
        if (nextStatus === 'entregue') {
          deliveryCode = element('input', 'delivery-code-input');
          deliveryCode.type = 'text';
          deliveryCode.inputMode = 'numeric';
          deliveryCode.maxLength = 4;
          deliveryCode.pattern = '[0-9]{4}';
          deliveryCode.placeholder = 'Código de 4 dígitos';
          deliveryCode.setAttribute('aria-label', `Código de entrega do pedido ${String(order.id).slice(0, 8)}`);
          controls.append(deliveryCode);
        }
        const advance = element('button', 'button button-primary', {
          em_preparacao: 'Iniciar preparo',
          saiu_para_entrega: 'Saiu para entrega',
          entregue: 'Confirmar entrega',
        }[nextStatus]);
        advance.type = 'button';
        advance.addEventListener('click', () => updateOrderStatus(order, nextStatus, deliveryCode?.value.trim()));
        controls.append(advance);
        if (['recebido', 'em_preparacao'].includes(order.status)) {
          const cancel = element('button', 'button button-quiet', 'Cancelar');
          cancel.type = 'button';
          cancel.addEventListener('click', () => updateOrderStatus(order, 'cancelado'));
          controls.append(cancel);
        }
        card.append(controls);
      }
      container.append(card);
    }
  }

  async function refreshMerchantData() {
    if (state.mode === 'demo') {
      renderMerchantProducts();
      renderMerchantOrders();
      return;
    }
    try {
      const [products, orders] = await Promise.all([
        apiRequest('/api/lojista/produtos'),
        apiRequest('/api/lojista/pedidos'),
      ]);
      state.merchantProducts = products.produtos || [];
      state.orders = orders.pedidos || [];
      renderMerchantProducts();
      renderMerchantOrders();
    } catch (error) {
      showMessage(error.message);
    }
  }

  async function toggleProduct(product) {
    const active = !product.ativo;
    if (state.mode === 'demo') {
      product.ativo = active;
      renderMerchantProducts();
      showMessage(`Produto ${active ? 'ativado' : 'pausado'} na demonstração.`, 'success');
      return;
    }
    try {
      const result = await apiRequest(`/api/lojista/produtos/${encodeURIComponent(product.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ ativo: active }),
      });
      state.merchantProducts = state.merchantProducts.map((item) => item.id === product.id ? result.produto : item);
      renderMerchantProducts();
      showMessage(`Produto ${active ? 'ativado' : 'pausado'}.`, 'success');
    } catch (error) {
      showMessage(error.message);
    }
  }

  async function updateOrderStatus(order, status, code) {
    if (status === 'entregue' && !/^\d{4}$/.test(code || '')) {
      showMessage('Informe o código de entrega de quatro dígitos.');
      return;
    }
    if (!window.confirm(`Atualizar o pedido para “${statusLabels[status]}”?`)) return;
    if (state.mode === 'demo') {
      if (status === 'entregue' && code !== order.codigo_seguranca) {
        showMessage('O código de retirada não confere.');
        return;
      }
      if (status === 'cancelado') {
        showMessage('Pedido demonstrativo cancelado. Nenhum estoque real foi alterado.', 'success');
      }
      order.status = status;
      renderMerchantOrders();
      return;
    }

    try {
      await apiRequest(`/api/lojista/pedidos/${encodeURIComponent(order.id)}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status, ...(code ? { codigo_seguranca: code } : {}) }),
      });
      await refreshMerchantData();
      showMessage('Status do pedido atualizado.', 'success');
    } catch (error) {
      showMessage(error.message);
    }
  }

  async function createProduct(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const product = {
      nome: String(formData.get('nome') || '').trim(),
      descricao: String(formData.get('descricao') || '').trim(),
      categoria: formData.get('categoria'),
      preco: Number(formData.get('preco')),
      estoque: Number(formData.get('estoque')),
      imagem_url: String(formData.get('imagem_url') || '').trim() || null,
    };

    if (state.mode === 'demo') {
      state.merchantProducts.unshift({ ...product, id: `demo-p-${Date.now()}`, ativo: true });
      renderMerchantProducts();
      form.reset();
      $('#product-stock').value = '0';
      showMessage('Produto adicionado apenas à demonstração local.', 'success');
      return;
    }
    try {
      const payload = await apiRequest('/api/lojista/produtos', {
        method: 'POST',
        body: JSON.stringify(product),
      });
      state.merchantProducts.unshift(payload.produto);
      renderMerchantProducts();
      form.reset();
      $('#product-stock').value = '0';
      showMessage('Produto cadastrado no catálogo.', 'success');
    } catch (error) {
      showMessage(error.message);
    }
  }

  function updateAuthFields() {
    const creatingAccount = !$('#name-field').hidden;
    const isMerchant = $('#role').value === 'lojista';
    $('#store-fields').hidden = !(creatingAccount && isMerchant);
    for (const id of ['store-name', 'store-address', 'store-latitude', 'store-longitude']) {
      $(`#${id}`).required = creatingAccount && isMerchant;
    }
  }

  async function submitAuth(event) {
    event.preventDefault();
    const creatingAccount = !$('#name-field').hidden;
    const form = event.currentTarget;
    const formData = new FormData(form);
    const payload = {
      email: String(formData.get('email') || '').trim(),
      senha: String(formData.get('senha') || ''),
      tipo_usuario: formData.get('tipo_usuario'),
    };
    if (creatingAccount) {
      payload.nome = String(formData.get('nome') || '').trim();
      if (payload.tipo_usuario === 'lojista') {
        payload.nome_fantasia = String(formData.get('nome_fantasia') || '').trim();
        payload.endereco = String(formData.get('endereco') || '').trim();
        payload.latitude = Number(formData.get('latitude'));
        payload.longitude = Number(formData.get('longitude'));
        payload.raio_entrega_km = Number(formData.get('raio_entrega_km') || 10);
      }
    }

    const submit = $('#auth-submit');
    submit.disabled = true;
    try {
      const response = await apiRequest(
        creatingAccount ? '/api/auth/cadastro' : '/api/auth/login',
        { method: 'POST', body: JSON.stringify(payload) },
      );
      setSession(response.usuario, 'api', response.token);
      showMessage(creatingAccount ? 'Conta criada com sucesso.' : 'Login realizado com sucesso.', 'success');
    } catch (error) {
      showMessage(error.message);
    } finally {
      submit.disabled = false;
    }
  }

  async function restoreSession() {
    const token = getToken();
    if (!token) return;
    try {
      const response = await apiRequest('/api/auth/me');
      state.mode = 'api';
      state.user = response.usuario;
      setModeBanner();
      showDashboard();
    } catch (error) {
      if (error.message.includes('expirou') || error.message.includes('não está mais disponível')) {
        try {
          localStorage.removeItem(tokenKey);
        } catch {
          showMessage('Não foi possível limpar a sessão expirada do navegador.');
        }
      } else {
        showMessage(error.message);
      }
    }
  }

  function useBrowserLocation() {
    if (!navigator.geolocation) {
      showMessage('Este navegador não oferece geolocalização. Informe latitude e longitude manualmente.');
      return;
    }
    const button = $('#geolocation-button');
    button.disabled = true;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;
        $('#customer-latitude').value = latitude.toFixed(6);
        $('#customer-longitude').value = longitude.toFixed(6);
        button.disabled = false;
        void searchStores(latitude, longitude);
      },
      (error) => {
        button.disabled = false;
        const reason = error.code === error.PERMISSION_DENIED
          ? 'Permita a localização no navegador ou informe as coordenadas manualmente.'
          : 'Não foi possível obter sua localização. Tente novamente ou informe as coordenadas.';
        showMessage(reason);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  $('#switch-auth').addEventListener('click', () => {
    $('#name-field').hidden = !$('#name-field').hidden;
    configureAuthForm();
    updateAuthFields();
  });
  $('#role').addEventListener('change', updateAuthFields);
  $('#auth-form').addEventListener('submit', submitAuth);
  $('#demo-button').addEventListener('click', startDemo);
  $('#signout-button').addEventListener('click', clearSession);
  $('#location-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const latitude = Number($('#customer-latitude').value);
    const longitude = Number($('#customer-longitude').value);
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      showMessage('Informe uma latitude entre -90 e 90 e uma longitude entre -180 e 180.');
      return;
    }
    void searchStores(latitude, longitude);
  });
  $('#geolocation-button').addEventListener('click', useBrowserLocation);
  $('#product-search').addEventListener('input', (event) => {
    state.search = event.target.value;
    renderStores();
  });
  $('#checkout-button').addEventListener('click', checkout);
  $('#refresh-orders').addEventListener('click', refreshOrders);
  $('#product-form').addEventListener('submit', createProduct);
  $('#refresh-products').addEventListener('click', refreshMerchantData);
  $('#refresh-merchant-orders').addEventListener('click', refreshMerchantData);

  configureAuthForm();
  renderCategoryFilters();
  showAuth();
  void restoreSession();
})();
