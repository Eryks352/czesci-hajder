/* ============================================================
   app.js — logika strony
   ------------------------------------------------------------
   Strona działa jako jedna aplikacja: zamiast przechodzić między
   plikami HTML, podmieniamy zawartość <main id="app">.
   Każdy widok ma własny adres z „#” (np. #/czesc/HJ-26-1230),
   więc linki można udostępniać, a odświeżenie i przycisk „Wstecz”
   działają także na GitHub Pages.

   Zawartość:
     1. Stan aplikacji
     2. Adresy (routing) i pamięć przewijania
     3. Renderowanie
     4. Wyszukiwanie i filtrowanie katalogu
     5. Koszyk i nakładki
     6. Obsługa zdarzeń (kliknięcia, zmiany, wpisywanie, formularze)
     7. Start
   ============================================================ */

"use strict";


/* ---------- 1. Stan aplikacji ---------- */

/** Domyślne ustawienia filtrów katalogu. */
function defaultFilters() {
  return {
    query: "",               // nazwa części lub numer OE
    categories: new Set(),   // zaznaczone kategorie
    makes: new Set(),        // zaznaczone marki
    model: "",               // wybrany model
    grades: new Set(),       // klasy stanu A / B / C
    maxPrice: "",            // cena maksymalna
    sort: "new",             // "new" | "asc" | "desc"
  };
}

const state = {
  route: { name: "home" },   // aktualny widok i jego parametry
  vin: "",                   // ostatnio sprawdzany numer VIN
  cart: loadCart(),          // kody części w koszyku
  simulationDone: false,     // czy zakończono symulację zamówienia (demo – nic nie jest wysyłane)
  filters: defaultFilters(),
  filtersOpen: false,        // panel filtrów na telefonie
  lastListHash: null,        // ostatnia lista wyników (do „Wróć do wyników”)
  partFromList: false,       // czy karta części została otwarta z listy (wtedy „Wróć” = Wstecz)
};

/** Skrót do querySelector. */
const $ = (selector) => document.querySelector(selector);

/** Koszyk przetrwa odświeżenie karty (tylko w tej karcie przeglądarki). */
function loadCart() {
  try {
    const saved = JSON.parse(sessionStorage.getItem("hajder-cart") || "[]");
    return saved.filter((code) => PARTS.some((part) => part.code === code));
  } catch (error) {
    return [];
  }
}

function saveCart() {
  try {
    sessionStorage.setItem("hajder-cart", JSON.stringify(state.cart));
  } catch (error) {
    /* brak dostępu do sessionStorage — koszyk zostaje tylko w pamięci */
  }
}


/* ---------- 2. Adresy (routing) i pamięć przewijania ---------- */

/** Stare adresy (#shop, #vin…) z poprzedniej wersji demo. */
const LEGACY_HASHES = {
  "#shop": "#/sklep",
  "#vin": "#/vin",
  "#kasacja": "#/kasacja",
  "#kontakt": "#/kontakt",
  "#checkout": "#/zamowienie",
  "#home": "#/",
};

/** Odczytuje filtry katalogu z parametrów adresu. */
function filtersFromParams(params) {
  const filters = defaultFilters();
  const list = (key) => (params.get(key) || "").split(",").filter(Boolean);
  filters.query = params.get("q") || "";
  list("kat").forEach((value) => filters.categories.add(value));
  list("marka").forEach((value) => filters.makes.add(value));
  filters.model = params.get("model") || "";
  list("stan").forEach((value) => filters.grades.add(value));
  filters.maxPrice = (params.get("cena") || "").replace(/\D/g, "");
  filters.sort = ["asc", "desc"].includes(params.get("sort")) ? params.get("sort") : "new";
  return filters;
}

/** Zamienia adres (#/…) na opis widoku. */
function parseRoute(hash) {
  hash = LEGACY_HASHES[hash] || hash || "#/";
  const [path, query = ""] = hash.replace(/^#/, "").split("?");
  const params = new URLSearchParams(query);
  const parts = path.split("/").filter(Boolean);

  switch (parts[0]) {
    case undefined:    return { name: "home" };
    case "sklep":      return { name: "shop", filters: filtersFromParams(params) };
    case "czesc":      return { name: "part", code: decodeURIComponent(parts[1] || "") };
    case "vin":        return { name: "vin", vin: cleanVin(params.get("v") || "") };
    case "kasacja":    return { name: "kasacja" };
    case "kontakt":    return { name: "kontakt" };
    case "zamowienie": return { name: "checkout" };
    default:           return { name: "home" };
  }
}

/** Pozycja przewijania zapamiętana osobno dla każdego adresu. */
const scrollMemory = new Map();
let isFreshNavigation = false;   // true = przejście z linku (przewiń na górę), false = Wstecz / Dalej
let previousRoute = null;

if ("scrollRestoration" in history) {
  history.scrollRestoration = "manual";
}

/** Przejście do adresu z linku lub przycisku. */
function navigate(hash) {
  scrollMemory.set(location.hash || "#/", window.scrollY);
  isFreshNavigation = true;
  if (location.hash === hash) {
    handleRoute();
  } else {
    location.hash = hash;    // wywoła „hashchange”
  }
}

/** Zmienia adres bez nowego wpisu w historii (np. po zmianie filtra). */
function replaceHash(hash) {
  try {
    history.replaceState(null, "", hash);
  } catch (error) {
    /* przy otwieraniu z dysku niektóre przeglądarki na to nie pozwalają */
  }
}

/** Wywoływane po każdej zmianie adresu. */
function handleRoute() {
  const route = parseRoute(location.hash);
  const fromRoute = previousRoute;

  state.route = route;
  state.filtersOpen = false;
  closeOverlay();

  if (route.name === "shop") {
    state.filters = route.filters;
    state.lastListHash = location.hash;
  }
  if (route.name === "part") {
    state.partFromList = Boolean(fromRoute && fromRoute.name === "shop");
  }
  if (route.name === "vin") {
    state.vin = route.vin;
  }
  if (route.name === "checkout" && state.cart.length > 0) {
    state.simulationDone = false;
  }

  render();
  closeMobileMenu();

  if (isFreshNavigation) {
    window.scrollTo({ top: 0 });
    focusHeading();
  } else {
    // Wstecz / Dalej / wejście z linku: przywróć zapamiętane przewijanie
    window.scrollTo({ top: scrollMemory.get(location.hash || "#/") || 0 });
    // Po powrocie z karty części ustaw fokus na tej części na liście
    if (fromRoute && fromRoute.name === "part") {
      const link = document.querySelector(`.pcard__title a[href="${partHash(fromRoute.code)}"]`);
      if (link) link.focus({ preventScroll: true });
    }
  }

  isFreshNavigation = false;
  previousRoute = route;
}

/** Fokus na nagłówku nowego widoku — czytnik ekranu ogłosi zmianę strony. */
function focusHeading() {
  const heading = $("#app h1");
  if (heading) heading.focus({ preventScroll: true });
}

/** Zapisuje przewijanie bieżącego adresu na bieżąco. */
let scrollTimer;
window.addEventListener("scroll", () => {
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => scrollMemory.set(location.hash || "#/", window.scrollY), 80);
}, { passive: true });


/* ---------- 3. Renderowanie ---------- */

/** Do której pozycji menu należy widok. */
const NAV_FOR_ROUTE = {
  home: "home", shop: "shop", part: "shop", vin: "vin",
  kasacja: "kasacja", kontakt: "kontakt", checkout: "",
};

const TITLE_SUFFIX = "Części Hajder – używane części samochodowe";

function buildView() {
  const route = state.route;
  switch (route.name) {
    case "shop":     return shopView(state, filterParts());
    case "part":     return partView(findPart(route.code), state, state.lastListHash || shopHash());
    case "vin":      return vinView(state);
    case "kasacja":  return scrapView();
    case "kontakt":  return contactView();
    case "checkout": return checkoutView(state);
    default:         return homeView(state);
  }
}

function pageTitle() {
  const route = state.route;
  const part = route.name === "part" && findPart(route.code);
  if (part) return `${part.name} – OE ${part.oe} – ${TITLE_SUFFIX}`;
  const names = { shop: "Katalog części", vin: "Wyszukiwarka VIN", kasacja: "Kasacja pojazdów", kontakt: "Kontakt", checkout: "Zamówienie (symulacja)" };
  return names[route.name] ? `${names[route.name]} – ${TITLE_SUFFIX}` : TITLE_SUFFIX;
}

/**
 * Rysuje aktualny widok i odświeża nagłówek.
 * Zachowuje fokus i kursor w polu, które miało fokus (po id),
 * żeby obsługa klawiaturą nie gubiła miejsca po zmianie filtra.
 */
function render() {
  const active = document.activeElement;
  const activeId = active && active.id && $("#app").contains(active) ? active.id : null;
  const caret = activeId && typeof active.selectionStart === "number" ? active.selectionStart : null;

  $("#app").innerHTML = buildView();
  document.title = pageTitle();

  if (activeId) {
    const field = document.getElementById(activeId);
    if (field) {
      field.focus({ preventScroll: true });
      if (caret !== null && typeof field.setSelectionRange === "function") {
        try { field.setSelectionRange(caret, caret); } catch (error) { /* np. pole liczbowe */ }
      }
    }
  }

  // Podświetlenie aktywnej pozycji menu
  const current = NAV_FOR_ROUTE[state.route.name];
  document.querySelectorAll(".main-nav a").forEach((link) => {
    if (link.dataset.nav === current) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });

  document.body.classList.toggle("no-scroll", state.filtersOpen);
  $("#cartCount").textContent = state.cart.length;
}


/* ---------- 4. Wyszukiwanie i filtrowanie katalogu ---------- */

function findPart(code) {
  return PARTS.find((part) => part.code === code);
}

/**
 * Czy część pasuje do wpisanego tekstu.
 * Numer OE porównujemy bez spacji i myślników („3C0 941 752 J” = „3C0941752J”),
 * nazwę — bez wielkości liter i polskich znaków, słowo po słowie.
 */
function matchesQuery(part, query) {
  const code = normalizeCode(query);
  const codes = [part.oe, part.code, part.donor.engine].map(normalizeCode);
  if (code.length >= 3 && codes.some((value) => value.includes(code))) return true;

  const text = foldText([
    part.name, part.category, part.donor.make, part.donor.model, part.donor.version,
  ].join(" "));
  return foldText(query).split(/\s+/).filter(Boolean).every((word) =>
    text.includes(word) || (word.length >= 3 && codes.some((value) => value.includes(normalizeCode(word))))
  );
}

/** Zwraca części spełniające aktualne filtry, posortowane. */
function filterParts() {
  const filters = state.filters;
  const query = filters.query.trim();

  const matches = PARTS.filter((part) => {
    if (filters.categories.size && !filters.categories.has(part.category)) return false;
    if (filters.makes.size && !filters.makes.has(part.donor.make)) return false;
    if (filters.model && part.donor.model !== filters.model) return false;
    if (filters.grades.size && !filters.grades.has(part.grade)) return false;
    if (filters.maxPrice && part.price > Number(filters.maxPrice)) return false;
    if (query && !matchesQuery(part, query)) return false;
    return true;
  });

  if (filters.sort === "asc") return matches.sort((a, b) => a.price - b.price);
  if (filters.sort === "desc") return matches.sort((a, b) => b.price - a.price);
  return matches.reverse(); // „Najnowsze” — ostatnio dodane na górze
}

/** Po zmianie filtra: nowy adres listy (bez wpisu w historii) i ponowne rysowanie. */
function applyFilters() {
  const hash = shopHash(state.filters);
  replaceHash(hash);
  state.lastListHash = hash;
  render();
}

/** Przełącza wartość w zbiorze (zaznacz / odznacz checkbox). */
function toggleInSet(set, value, isOn) {
  if (isOn) {
    set.add(value);
  } else {
    set.delete(value);
  }
}

function setFiltersOpen(isOpen) {
  state.filtersOpen = isOpen;
  render();
  if (isOpen) {
    const first = $("#filtersPanel input, #filtersPanel select");
    if (first) first.focus();
  } else {
    const button = $("[data-open-filters]");
    if (button) button.focus({ preventScroll: true });
  }
}


/* ---------- 5. Koszyk i nakładki ---------- */

/** Pokazuje krótki komunikat na dole ekranu. */
function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  $("#toastHost").replaceChildren(toast);

  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.remove(), 2600);
}

/** Dodaje część do koszyka (każda część jest w jednym egzemplarzu). */
function addToCart(code) {
  if (state.cart.includes(code)) {
    showToast("Ta część jest już w koszyku – to pojedynczy egzemplarz.");
    return;
  }
  state.cart.push(code);
  saveCart();
  showToast("Dodano do koszyka: " + findPart(code).name);
}

function removeFromCart(code) {
  state.cart = state.cart.filter((item) => item !== code);
  saveCart();
}

function openCart() {
  $("#overlay").innerHTML = cartDrawer(state);
  const closeButton = $("#overlay .drawer .close");
  if (closeButton) closeButton.focus();
}

function closeOverlay() {
  const wasOpen = $("#overlay").innerHTML !== "";
  $("#overlay").innerHTML = "";
  return wasOpen;
}

/** Kopiuje tekst do schowka; jeśli się nie da, pokazuje go na przycisku. */
function copyToClipboard(button, text) {
  const showText = () => { button.textContent = text; };
  try {
    navigator.clipboard.writeText(text).then(
      () => { button.textContent = "Skopiowano"; },
      showText
    );
  } catch (error) {
    showText();
  }
}

/** Wypełnia formularz zamówienia fikcyjnymi danymi — żeby nie wpisywać prawdziwych. */
const TEST_ORDER_DATA = {
  orderName: "Jan Testowy",
  orderPhone: "000 000 000",
  orderEmail: "test@example.com",
  orderAddress: "ul. Przykładowa 1, 00-000 Testowo",
};

function fillTestData() {
  Object.entries(TEST_ORDER_DATA).forEach(([id, value]) => {
    const field = document.getElementById(id);
    if (field) field.value = value;
  });
  showToast("Wpisano fikcyjne dane testowe.");
}

function closeMobileMenu() {
  $("#mainNav").classList.remove("is-open");
  $("#menuToggle").setAttribute("aria-expanded", "false");
}


/* ---------- 6. Obsługa zdarzeń ---------- */

/* 6a. Kliknięcia — jedna obsługa dla całej strony (delegacja zdarzeń) */
document.addEventListener("click", (event) => {
  // Kliknięcie w przyciemnione tło zamyka nakładkę
  if (event.target.matches(".scrim")) {
    closeOverlay();
    $("#cartBtn").focus();
    return;
  }

  const target = event.target.closest("button, a");
  if (!target) return;
  const data = target.dataset;

  // Linki wewnętrzne (#/…): zapamiętaj przewijanie i przewiń nowy widok na górę.
  // „Wróć do wyników” cofa w historii, żeby odtworzyć listę z filtrami i przewijaniem.
  const href = target.getAttribute("href");

  // „Przejdź do treści” — fokus na treści bez zmiany adresu
  if ("skip" in data) {
    event.preventDefault();
    $("#app").focus();
    return;
  }

  if (target.tagName === "A" && href && href.startsWith("#/")) {
    event.preventDefault();
    if ("back" in data && state.partFromList) {
      history.back();
    } else {
      navigate(href);
    }
    return;
  }

  // Przykładowy VIN
  if (data.exampleVin) {
    navigate(vinHash(data.exampleVin));
    return;
  }

  // Dodanie do koszyka
  if (data.add) {
    addToCart(data.add);
    render();
    return;
  }

  // Zdjęcia w galerii karty części
  if (data.photo) {
    const part = findPart(state.route.code);
    const photo = part && part.photos[Number(data.photo)];
    if (photo) {
      $("#galleryMain").src = photo.src;
      $("#galleryMain").alt = `${part.name} – ${photo.caption}`;
      $("#galleryCaption").textContent = photo.caption;
    }
    return;
  }

  // Zamknięcie nakładki
  if ("close" in data) {
    closeOverlay();
    $("#cartBtn").focus();
    return;
  }

  // Usunięcie z koszyka
  if (data.remove) {
    removeFromCart(data.remove);
    render();
    openCart();
    return;
  }

  // Przejście do zamówienia
  if ("checkout" in data) {
    state.simulationDone = false;
    navigate("#/zamowienie");
    return;
  }

  // Panel filtrów na telefonie
  if ("openFilters" in data) {
    setFiltersOpen(true);
    return;
  }
  if ("closeFilters" in data) {
    setFiltersOpen(false);
    return;
  }

  // Wyczyszczenie filtrów (tekst wyszukiwania zostaje)
  if ("resetFilters" in data) {
    const query = state.filters.query;
    state.filters = defaultFilters();
    state.filters.query = query;
    applyFilters();
    return;
  }

  // Wyczyszczenie wszystkiego: filtrów i wyszukiwania
  if ("resetAll" in data) {
    state.filters = defaultFilters();
    applyFilters();
    const field = $("#filterQuery");
    if (field) field.focus();
    return;
  }

  // Usunięcie pojedynczego filtra (chip)
  if (data.removeFilter) {
    const filters = state.filters;
    const value = data.value;
    switch (data.removeFilter) {
      case "category": filters.categories.delete(value); break;
      case "make":     filters.makes.delete(value); filters.model = ""; break;
      case "model":    filters.model = ""; break;
      case "grade":    filters.grades.delete(value); break;
      case "price":    filters.maxPrice = ""; break;
      case "query":    filters.query = ""; break;
    }
    applyFilters();
    const nextChip = $(".chips .chip") || $("#filterQuery");
    if (nextChip) nextChip.focus();
    return;
  }

  // Dane testowe w zamówieniu (demo)
  if ("testData" in data) {
    fillTestData();
    return;
  }

  // Kopiowanie numeru telefonu / numeru OE
  if (data.copy) {
    copyToClipboard(target, data.copy);
  }
});

/* Przycisk koszyka i menu mobilne */
$("#cartBtn").addEventListener("click", openCart);

$("#menuToggle").addEventListener("click", (event) => {
  const nav = $("#mainNav");
  nav.classList.toggle("is-open");
  event.currentTarget.setAttribute("aria-expanded", nav.classList.contains("is-open"));
});

/* Esc zamyka koszyk, panel filtrów i menu */
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (closeOverlay()) {
    $("#cartBtn").focus();
  } else if (state.filtersOpen) {
    setFiltersOpen(false);
  } else if ($("#mainNav").classList.contains("is-open")) {
    closeMobileMenu();
    $("#menuToggle").focus();
  }
});

/* Zmiana adresu: link, Wstecz / Dalej, wklejony adres */
window.addEventListener("hashchange", handleRoute);


/* 6b. Zmiany w polach wyboru (checkboxy, listy, opcje dostawy) */
document.addEventListener("change", (event) => {
  const field = event.target;
  const filters = state.filters;

  if (field.dataset.filterCategory) {
    toggleInSet(filters.categories, field.dataset.filterCategory, field.checked);
    applyFilters();
  } else if (field.dataset.filterMake) {
    toggleInSet(filters.makes, field.dataset.filterMake, field.checked);
    filters.model = "";
    applyFilters();
  } else if (field.dataset.filterGrade) {
    toggleInSet(filters.grades, field.dataset.filterGrade, field.checked);
    applyFilters();
  } else if (field.id === "filterModel") {
    filters.model = field.value;
    applyFilters();
  } else if (field.id === "filterSort") {
    filters.sort = field.value;
    applyFilters();
  } else if (field.id === "homeMake") {
    // Wybór marki na stronie głównej uzupełnia listę modeli
    const modelSelect = $("#homeModel");
    const models = [...new Set(
      DONORS.filter((donor) => donor.make === field.value).map((donor) => donor.model)
    )];
    modelSelect.disabled = !field.value;
    modelSelect.innerHTML = `<option value="">${field.value ? "Wszystkie modele" : "Model"}</option>`
      + models.map((model) => `<option>${model}</option>`).join("");
  } else if (field.name === "shipping") {
    // Zmiana sposobu dostawy przelicza sumę
    const shippingCost = Number(field.value);
    const totalEl = $("#orderTotal");
    const subtotal = Number(totalEl.dataset.subtotal);
    $("#shippingCost").textContent = formatPrice(shippingCost);
    totalEl.textContent = formatPrice(subtotal + shippingCost);
  }
});


/* 6c. Wpisywanie tekstu (z opóźnieniem, żeby nie rysować przy każdej literze) */
let typingTimer;

document.addEventListener("input", (event) => {
  const field = event.target;

  // Licznik znaków pod polem VIN
  if (field.id === "vinMain" && $("#vinCount")) {
    $("#vinCount").innerHTML = vinCounter(cleanVin(field.value));
  }

  // Wyszukiwanie w katalogu
  if (field.id === "filterQuery") {
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      state.filters.query = field.value;
      applyFilters();
    }, 300);
  }

  // Cena maksymalna
  if (field.id === "filterMaxPrice") {
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => {
      state.filters.maxPrice = field.value.replace(/\D/g, "");
      applyFilters();
    }, 400);
  }
});


/* 6d. Formularze
   Wersja demonstracyjna: formularze niczego nie wysyłają (brak fetch / serwera).
   Po akcji pokazujemy jasną informację, że nic nie zostało wysłane. */
document.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;

  switch (form.id) {
    // Wyszukiwanie: strona główna
    case "homeSearch": {
      const filters = defaultFilters();
      filters.query = $("#homeQuery").value.trim();
      navigate(shopHash(filters));
      break;
    }

    // Wyszukiwanie: katalog (Enter — bez czekania na opóźnienie)
    case "shopSearch":
      clearTimeout(typingTimer);
      state.filters.query = $("#filterQuery").value.trim();
      applyFilters();
      break;

    // Wybierz auto: marka i model
    case "homeCarForm": {
      const filters = defaultFilters();
      const make = $("#homeMake").value;
      if (make) filters.makes.add(make);
      filters.model = $("#homeModel").value;
      navigate(shopHash(filters));
      break;
    }

    // Wyszukiwarka VIN
    case "vinForm":
      navigate(vinHash(cleanVin($("#vinMain").value)));
      break;

    // Zapytanie o część
    case "askForm":
      $("#askResult").innerHTML = `
        <div class="notice notice--demo">
          <b>Symulacja zakończona. Zapytanie nie zostało wysłane</b> – to wersja demonstracyjna.
          Aby zapytać o część, zadzwoń: <span class="mono">666 285 795</span>.
        </div>`;
      form.reset();
      break;

    // Wycena kasacji
    case "scrapForm":
      $("#scrapResult").innerHTML = `
        <div class="notice notice--demo">
          <b>Symulacja zakończona. Prośba o wycenę nie została wysłana</b> – to wersja demonstracyjna.
          Aby wycenić auto, zadzwoń: <span class="mono">797 807 809</span>.
        </div>`;
      form.reset();
      break;

    // Zamówienie (symulacja)
    case "checkoutForm":
      state.simulationDone = true;
      state.cart = [];
      saveCart();
      render();
      window.scrollTo({ top: 0 });
      focusHeading();
      break;
  }
});


/* ---------- 7. Start ---------- */

// Stary adres (#shop) zamieniamy na nowy (#/sklep)
if (LEGACY_HASHES[location.hash]) {
  replaceHash(LEGACY_HASHES[location.hash]);
}

handleRoute();
