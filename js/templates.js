/* ============================================================
   templates.js — szablony HTML
   ------------------------------------------------------------
   Każda funkcja zwraca gotowy fragment HTML jako tekst.
   Funkcje nie zmieniają stanu — dostają go jako parametr,
   a app.js wstawia wynik do strony.

   Zawartość:
     Pomocnicze:  escapeHtml, formatPrice, adresy podstron (shopHash, partHash, vinHash)
     Elementy:    gradeTag, partPhoto, partCard, partGrid, donorCard, vinCounter, pageHead
     Widoki:      homeView, shopView, partView, vinView, scrapView, contactView, checkoutView
     Nakładki:    cartDrawer
   ============================================================ */

"use strict";


/* ============================================================
   Pomocnicze
   ============================================================ */

/** Zabezpiecza tekst przed wstawieniem jako HTML. */
function escapeHtml(value) {
  return String(value).replace(/[&<>"]/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
  }[char]));
}

/** 3400 → „3 400 zł” */
function formatPrice(value) {
  return value.toLocaleString("pl-PL") + " zł";
}

/** Pluralizacja: 1 wynik, 2 wyniki, 5 wyników. */
function plural(count, one, few, many) {
  const lastTwo = count % 100;
  const last = count % 10;
  if (count === 1) return one;
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return few;
  return many;
}


/* ---------- Adresy podstron ----------
   Adresy oparte na „#”, więc działają na GitHub Pages i po odświeżeniu:
     #/                          start
     #/sklep?q=…&kat=…&marka=…   katalog z wyszukiwaniem i filtrami
     #/czesc/HJ-26-1230          karta części
     #/vin?v=WVW…                wyszukiwarka VIN
     #/kasacja, #/kontakt, #/zamowienie
*/

/** Filtry katalogu → adres, np. #/sklep?q=reflektor&marka=Volkswagen */
function shopHash(filters = {}) {
  const params = new URLSearchParams();
  const list = (value) => [...(value || [])].join(",");
  if (filters.query) params.set("q", filters.query);
  if (list(filters.categories)) params.set("kat", list(filters.categories));
  if (list(filters.makes)) params.set("marka", list(filters.makes));
  if (filters.model) params.set("model", filters.model);
  if (list(filters.grades)) params.set("stan", list(filters.grades));
  if (filters.maxPrice) params.set("cena", filters.maxPrice);
  if (filters.sort && filters.sort !== "new") params.set("sort", filters.sort);
  const query = params.toString();
  return "#/sklep" + (query ? "?" + query : "");
}

function partHash(code) {
  return "#/czesc/" + encodeURIComponent(code);
}

function vinHash(vin) {
  return "#/vin" + (vin ? "?v=" + encodeURIComponent(vin) : "");
}


/* ============================================================
   Elementy wielokrotnego użytku
   ============================================================ */

/** Etykieta klasy stanu: „Klasa A”. */
function gradeTag(grade) {
  return `<span class="tag grade grade--${grade.toLowerCase()}">Klasa ${grade}</span>`;
}

const CAMERA_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/><path d="M3 3l18 18"/></svg>`;

/**
 * Zdjęcie egzemplarza albo neutralne „Brak zdjęcia egzemplarza”.
 * Pokazujemy tylko zatwierdzone zdjęcia konkretnej części (PART_PHOTOS w data.js).
 */
function partPhoto(part, size = "card") {
  const photo = part.photos[0];
  if (photo) {
    return `<img class="photo photo--${size}" loading="lazy" src="${escapeHtml(photo.src)}"
                 alt="${escapeHtml(part.name)} – ${escapeHtml(photo.caption)}">`;
  }
  return `
    <span class="nophoto nophoto--${size}">
      ${CAMERA_ICON}
      <span>Brak zdjęcia egzemplarza</span>
    </span>`;
}

/**
 * Karta części na liście. Bez otwierania karty widać: zdjęcie, nazwę,
 * numer OE, auto dawcę (model i rocznik), stan i cenę.
 */
function partCard(part, inCart) {
  const donor = part.donor;
  const href = partHash(part.code);

  return `
    <article class="pcard">
      <a class="pcard__photo" href="${href}" tabindex="-1" aria-hidden="true">${partPhoto(part, "card")}</a>
      <div class="pcard__body">
        <h3 class="pcard__title"><a href="${href}">${escapeHtml(part.name)}</a></h3>
        <dl class="pcard__meta">
          <div><dt>OE</dt><dd class="mono">${escapeHtml(part.oe)}</dd></div>
          <div><dt>Z auta</dt><dd>${donor.make} ${donor.model}, ${donor.year}</dd></div>
          <div><dt>Stan</dt><dd>${gradeTag(part.grade)} <span class="muted">${GRADES[part.grade]}</span></dd></div>
        </dl>
      </div>
      <div class="pcard__foot">
        <span class="price">${formatPrice(part.price)}</span>
        <button class="add ${inCart ? "is-in" : ""}" data-add="${part.code}"
                aria-label="${inCart ? "W koszyku" : "Do koszyka"}: ${escapeHtml(part.name)}">
          ${inCart ? "W koszyku" : "Do koszyka"}
        </button>
      </div>
    </article>`;
}

/** Lista kart części. */
function partGrid(parts, cart) {
  return `<div class="plist">${parts.map((part) => partCard(part, cart.includes(part.code))).join("")}</div>`;
}

/** Karta auta-dawcy — link do katalogu z częściami z tego auta. */
function donorCard(donor) {
  const partsCount = PARTS.filter((part) => part.donorId === donor.id).length;
  const href = shopHash({ makes: [donor.make], model: donor.model });

  return `
    <a class="donor" href="${href}">
      <h3>${donor.make} ${donor.model}</h3>
      <p class="donor__spec">${donor.year} · ${donor.version} · silnik <span class="mono">${donor.engine}</span></p>
      <span class="donor__link">${partsCount} ${plural(partsCount, "część", "części", "części")} w katalogu →</span>
    </a>`;
}

/** Licznik znaków pod polem VIN. */
function vinCounter(vin) {
  const hasForbidden = /[IOQ]/.test(vin);
  const message = hasForbidden
    ? `<b class="is-bad">Litery I, O, Q nie występują w VIN</b>`
    : "Pole E w dowodzie rejestracyjnym";

  return `
    <span>${message}</span>
    <span><b class="${vin.length > 17 ? "is-bad" : ""}">${vin.length}</b> / 17</span>`;
}

/** Niski, grafitowy nagłówek podstrony (bez zdjęć poglądowych). */
function pageHead(eyebrow, title, text = "") {
  return `
    <section class="page-head">
      <div class="wrap">
        <span class="eyebrow">${eyebrow}</span>
        <h1 tabindex="-1">${title}</h1>
        ${text ? `<p>${text}</p>` : ""}
      </div>
    </section>`;
}

/** Pole wyszukiwania „Nazwa części lub numer OE”. */
function searchForm(id, inputId, value, dark) {
  return `
    <form class="search ${dark ? "search--dark" : ""}" id="${id}" role="search">
      <label class="sr-only" for="${inputId}">Nazwa części lub numer OE</label>
      <input class="input search__input" id="${inputId}" type="search" enterkeyhint="search"
             autocomplete="off" spellcheck="false" placeholder="Nazwa części lub numer OE"
             value="${escapeHtml(value)}">
      <button class="btn btn--red search__btn" type="submit">Szukaj</button>
    </form>`;
}


/* ============================================================
   Widok: strona główna
   ============================================================ */

function homeView(state) {
  const newestParts = PARTS.slice(-8).reverse();

  const stationPhotos = STATION_PHOTOS.length > 0
    ? `<div class="station__photos">${STATION_PHOTOS.map((photo) => `
         <figure><img loading="lazy" src="${escapeHtml(photo.src)}" alt="${escapeHtml(photo.caption)}">
         <figcaption>${escapeHtml(photo.caption)}</figcaption></figure>`).join("")}</div>`
    : "";

  return `
    <!-- Start: wyszukiwanie od razu na pierwszym ekranie -->
    <section class="start">
      <div class="wrap">
        <p class="start__brand">Części Hajder · stacja demontażu pojazdów, Wólka Sokołowska</p>
        <h1 tabindex="-1">Używane części samochodowe z demontażu</h1>

        ${searchForm("homeSearch", "homeQuery", "", true)}

        <form class="carpick" id="homeCarForm" aria-label="Wybierz auto">
          <span class="carpick__label" aria-hidden="true">Wybierz auto</span>
          <select class="input" id="homeMake" aria-label="Marka">
            <option value="">Marka</option>
            ${MAKES.map((make) => `<option>${make}</option>`).join("")}
          </select>
          <select class="input" id="homeModel" aria-label="Model" disabled>
            <option value="">Model</option>
          </select>
          <button class="btn btn--white" type="submit">Pokaż części</button>
        </form>

        <p class="start__hint">
          Masz numer VIN? <a href="${vinHash()}">Odczytaj VIN</a> – pomoże zawęzić wyniki.
          Zgodność części potwierdź po numerze OE.
        </p>
      </div>
    </section>

    <!-- Kategorie -->
    <section class="section section--tight">
      <div class="wrap">
        <h2 class="h-sec">Kategorie</h2>
        <nav class="catlist" aria-label="Kategorie części">
          ${CATEGORIES.map((category) => `
            <a href="${shopHash({ categories: [category] })}">
              ${category}<span>${PARTS.filter((part) => part.category === category).length}</span>
            </a>`).join("")}
        </nav>
      </div>
    </section>

    <!-- Najnowsze oferty -->
    <section class="section section--white">
      <div class="wrap">
        <div class="sec-head">
          <h2 class="h-sec">Nowe w katalogu</h2>
          <a class="more" href="${shopHash()}">Wszystkie oferty (${PARTS.length})</a>
        </div>
        ${partGrid(newestParts, state.cart)}
      </div>
    </section>

    <!-- Auta rozebrane ostatnio -->
    <section class="section section--tight">
      <div class="wrap">
        <h2 class="h-sec">Części według auta</h2>
        <div class="donors">
          ${DONORS.slice(0, 6).map((donor) => donorCard(donor)).join("")}
        </div>
      </div>
    </section>

    <!-- O stacji — tylko sprawdzone dane z kasacjahajder.pl -->
    <section class="section section--white station">
      <div class="wrap">
        <h2 class="h-sec">Stacja demontażu Hajder</h2>
        <div class="station__grid">
          <div>
            <p>
              Części pochodzą z aut rozbieranych w stacji demontażu w Wólce Sokołowskiej.
              Firma zajmuje się też kasacją pojazdów. Na części obowiązuje 14-dniowa gwarancja rozruchowa.
            </p>
            <p class="station__links">
              <a href="#/kontakt">Kontakt i dojazd</a> · <a href="#/kasacja">Kasacja pojazdów</a>
            </p>
          </div>
          <ul class="station__facts">
            <li><span>Adres</span>Wólka Sokołowska 237, 36-050 Sokołów Małopolski</li>
            <li><span>Sprzedaż części</span><a class="mono" href="tel:+48666285795">666 285 795</a></li>
            <li><span>Kasacja pojazdów</span><a class="mono" href="tel:+48797807809">797 807 809</a></li>
          </ul>
        </div>
        ${stationPhotos}
      </div>
    </section>`;
}


/* ============================================================
   Widok: katalog (lista z filtrami)
   ============================================================ */

/** Liczba aktywnych filtrów (bez wyszukiwanego tekstu i sortowania). */
function activeFilterCount(filters) {
  return filters.categories.size + filters.makes.size + filters.grades.size
    + (filters.model ? 1 : 0) + (filters.maxPrice ? 1 : 0);
}

/**
 * @param {object}   state
 * @param {object[]} results  części po filtrowaniu (z app.js)
 */
function shopView(state, results) {
  const filters = state.filters;

  // Modele dostępne dla zaznaczonych marek
  const models = [...new Set(
    DONORS
      .filter((donor) => filters.makes.size === 0 || filters.makes.has(donor.make))
      .map((donor) => donor.model)
  )];

  // Aktywne filtry jako chipsy [typ, wartość]
  const chips = [
    ...(filters.query ? [["query", filters.query]] : []),
    ...[...filters.categories].map((value) => ["category", value]),
    ...[...filters.makes].map((value) => ["make", value]),
    ...(filters.model ? [["model", filters.model]] : []),
    ...[...filters.grades].map((value) => ["grade", value]),
    ...(filters.maxPrice ? [["price", filters.maxPrice]] : []),
  ];

  const chipLabel = (type, value) => ({
    grade: `Klasa ${value}`,
    query: `„${value}”`,
    price: `do ${formatPrice(Number(value))}`,
  }[type] || value);

  const checkbox = (id, attr, value, checked, label, count) => `
    <label class="chk" for="${id}">
      <input type="checkbox" id="${id}" ${attr}="${escapeHtml(value)}" ${checked ? "checked" : ""}>
      ${label}
      ${count !== undefined ? `<span class="n">${count}</span>` : ""}
    </label>`;

  const filterCount = activeFilterCount(filters);
  const resultsLabel = `${results.length} ${plural(results.length, "oferta", "oferty", "ofert")}`;

  return `
    ${pageHead("Katalog części", "Części używane",
      "Oferty, stan i ceny w wersji demonstracyjnej są przykładowe.")}

    <section class="section section--tight">
      <div class="wrap">
        ${searchForm("shopSearch", "filterQuery", filters.query, false)}

        <div class="shop">
          <!-- Filtry: na komputerze w kolumnie, na telefonie jako panel -->
          <aside class="filters ${state.filtersOpen ? "is-open" : ""}" id="filtersPanel" aria-label="Filtry">
            <div class="filters__head">
              <h2>Filtry</h2>
              <button class="close" type="button" data-close-filters aria-label="Zamknij filtry">×</button>
            </div>

            <fieldset class="filters__group">
              <legend>Kategoria</legend>
              ${CATEGORIES.map((category, index) => checkbox(
                `f-cat-${index}`, "data-filter-category", category, filters.categories.has(category), category,
                PARTS.filter((part) => part.category === category).length
              )).join("")}
            </fieldset>

            <fieldset class="filters__group">
              <legend>Marka</legend>
              ${MAKES.map((make, index) => checkbox(
                `f-make-${index}`, "data-filter-make", make, filters.makes.has(make), make,
                PARTS.filter((part) => part.donor.make === make).length
              )).join("")}
            </fieldset>

            <div class="field">
              <label for="filterModel">Model</label>
              <select class="input" id="filterModel">
                <option value="">Wszystkie</option>
                ${models.map((model) => `<option ${filters.model === model ? "selected" : ""}>${model}</option>`).join("")}
              </select>
            </div>

            <fieldset class="filters__group">
              <legend>Stan</legend>
              ${Object.entries(GRADES).map(([grade, label]) => checkbox(
                `f-grade-${grade}`, "data-filter-grade", grade, filters.grades.has(grade), `${grade} – ${label}`
              )).join("")}
            </fieldset>

            <div class="field">
              <label for="filterMaxPrice">Cena do (zł)</label>
              <input class="input" id="filterMaxPrice" inputmode="numeric" placeholder="np. 500"
                     value="${escapeHtml(filters.maxPrice)}">
            </div>

            <div class="filters__foot">
              <button class="btn btn--red filters__show" type="button" data-close-filters>Pokaż ${resultsLabel}</button>
              <button class="btn btn--line" type="button" data-reset-filters>Wyczyść filtry</button>
            </div>
          </aside>

          <!-- Lista części -->
          <div class="shop__main">
            <div class="toolbar">
              <p class="result-count" aria-live="polite"><b>${resultsLabel}</b></p>
              <button class="btn btn--line toolbar__filters" type="button" data-open-filters
                      aria-controls="filtersPanel" aria-expanded="${state.filtersOpen}">
                Filtry${filterCount ? ` (${filterCount})` : ""}
              </button>
              <label class="sort" for="filterSort">
                <span>Sortuj</span>
                <select class="input" id="filterSort">
                  <option value="new"  ${filters.sort === "new" ? "selected" : ""}>Najnowsze</option>
                  <option value="asc"  ${filters.sort === "asc" ? "selected" : ""}>Cena rosnąco</option>
                  <option value="desc" ${filters.sort === "desc" ? "selected" : ""}>Cena malejąco</option>
                </select>
              </label>
            </div>

            ${chips.length > 0 ? `
              <div class="chips" aria-label="Aktywne filtry">
                ${chips.map(([type, value]) => `
                  <button class="chip" type="button" data-remove-filter="${type}" data-value="${escapeHtml(value)}"
                          aria-label="Usuń filtr: ${escapeHtml(chipLabel(type, value))}">
                    ${escapeHtml(chipLabel(type, value))} <span aria-hidden="true">✕</span>
                  </button>`).join("")}
                <button class="chip chip--clear" type="button" data-reset-all>Wyczyść wszystko</button>
              </div>` : ""}

            ${results.length > 0 ? partGrid(results, state.cart) : `
              <div class="empty">
                <h2>Brak ofert${filters.query ? ` dla „${escapeHtml(filters.query)}”` : " dla tych filtrów"}</h2>
                <ul class="clean">
                  <li>Sprawdź pisownię nazwy albo numeru OE – spacje i myślniki nie mają znaczenia.</li>
                  <li>Usuń część filtrów albo wyczyść wszystko.</li>
                  <li>Katalog demo ma tylko ${PARTS.length} przykładowych ofert. O inne części zapytaj telefonicznie.</li>
                </ul>
                <div class="empty__actions">
                  <button class="btn btn--red" type="button" data-reset-all>Wyczyść wyszukiwanie</button>
                  <a class="btn btn--line" href="tel:+48666285795">Zadzwoń: 666 285 795</a>
                </div>
              </div>`}
          </div>
        </div>
      </div>
    </section>`;
}


/* ============================================================
   Widok: karta części (własny adres #/czesc/KOD)
   ============================================================ */

function partGallery(part) {
  if (part.photos.length === 0) {
    return `
      <div class="gallery">
        ${partPhoto(part, "large")}
        <p class="gallery__note">
          Zdjęcia tego egzemplarza nie zostały jeszcze dodane. W ofercie powinny się znaleźć:
          cała część, etykieta z numerem OE, mocowania i ewentualne uszkodzenia.
        </p>
      </div>`;
  }

  const [first, ...rest] = part.photos;
  return `
    <div class="gallery">
      <figure class="gallery__main">
        <img id="galleryMain" src="${escapeHtml(first.src)}" alt="${escapeHtml(part.name)} – ${escapeHtml(first.caption)}">
        <figcaption id="galleryCaption">${escapeHtml(first.caption)}</figcaption>
      </figure>
      ${rest.length > 0 ? `
        <div class="gallery__thumbs">
          ${part.photos.map((photo, index) => `
            <button type="button" data-photo="${index}" aria-label="Zdjęcie: ${escapeHtml(photo.caption)}">
              <img src="${escapeHtml(photo.src)}" alt="">
            </button>`).join("")}
        </div>` : ""}
    </div>`;
}

/**
 * @param {object|undefined} part
 * @param {object} state
 * @param {string} backHash  adres listy, z której przyszedł użytkownik
 */
function partView(part, state, backHash) {
  if (!part) {
    return `
      ${pageHead("Katalog części", "Nie znaleziono oferty",
        "Ta oferta nie istnieje albo została już sprzedana.")}
      <section class="section"><div class="wrap">
        <a class="btn btn--red" href="${shopHash()}">Przejdź do katalogu</a>
      </div></section>`;
  }

  const donor = part.donor;
  const inCart = state.cart.includes(part.code);
  const sameDonor = PARTS.filter((item) => item.donorId === part.donorId && item.code !== part.code);

  return `
    <section class="section section--tight part-page">
      <div class="wrap">
        <nav class="crumbs" aria-label="Nawigacja">
          <a href="${backHash}" data-back>← ${backHash === shopHash() ? "Katalog części" : "Wróć do wyników"}</a>
        </nav>

        <div class="part">
          <div class="part__gallery">${partGallery(part)}</div>

          <div class="part__info">
            <p class="part__cat">${part.category} · oferta <span class="mono">${part.code}</span></p>
            <h1 tabindex="-1">${escapeHtml(part.name)}</h1>
            <p class="part__fit">Z auta: <b>${donor.make} ${donor.model}, ${donor.year}</b></p>

            <div class="oe-box">
              <span class="oe-box__label">Numer OE</span>
              <span class="oe-box__value mono">${escapeHtml(part.oe)}</span>
              <button class="copy" type="button" data-copy="${escapeHtml(part.oe)}" aria-label="Kopiuj numer OE ${escapeHtml(part.oe)}">Kopiuj</button>
            </div>

            <div class="part__buy">
              <span class="price">${formatPrice(part.price)}<small>brutto</small></span>
              <button class="btn ${inCart ? "btn--dark" : "btn--red"}" type="button" data-add="${part.code}">
                ${inCart ? "W koszyku" : "Dodaj do koszyka"}
              </button>
            </div>

            <div class="notice notice--demo">
              <b>Oferta przykładowa.</b> Stan, opis, cena i dostępność nie dotyczą prawdziwego egzemplarza.
            </div>

            <div class="part__section">
              <h2>Stan</h2>
              <p>${gradeTag(part.grade)} <span class="muted">${GRADES[part.grade]}</span></p>
              <p>${escapeHtml(part.note)}</p>
            </div>

            <div class="part__section">
              <h2>Zawartość zestawu</h2>
              <p>${part.includes ? escapeHtml(part.includes) : `<span class="muted">Brak danych w ofercie.</span>`}</p>
            </div>

            <div class="part__section">
              <h2>Auto dawca</h2>
              <dl class="spec">
                <dt>Marka i model</dt> <dd>${donor.make} ${donor.model}</dd>
                <dt>Rok produkcji</dt> <dd>${donor.year}</dd>
                <dt>Wersja</dt>        <dd>${donor.version}</dd>
                <dt>Kod silnika</dt>   <dd class="mono">${donor.engine}</dd>
                <dt>Przebieg</dt>      <dd>${donor.mileage} km</dd>
                <dt>Lakier</dt>        <dd>${donor.color}</dd>
              </dl>
            </div>

            <div class="part__section">
              <h2>Gwarancja</h2>
              <p>14 dni gwarancji rozruchowej.</p>
            </div>

            <div class="fitbox">
              <h2>Czy pasuje do Twojego auta?</h2>
              <p>
                Porównaj numer OE z częścią w swoim aucie albo zadzwoń przed zakupem.
                Numer VIN pomaga zawęzić wyszukiwanie, ale nie daje pewnego wyniku.
              </p>
              <a class="btn btn--dark" href="tel:+48666285795">Zadzwoń: 666 285 795</a>
            </div>
          </div>
        </div>

        ${sameDonor.length > 0 ? `
          <div class="same-donor">
            <h2 class="h-sec">Inne części z tego auta</h2>
            ${partGrid(sameDonor, state.cart)}
          </div>` : ""}
      </div>
    </section>`;
}


/* ============================================================
   Widok: wyszukiwarka VIN
   ============================================================ */

/** Wynik odczytu VIN: tabela + formularz zapytania + pasujące części. */
function vinResult(decoded, state) {
  const vin = decoded.vin;
  const match = findPartsForVin(decoded);

  // VIN rozbity na pojedyncze znaki z numerami pozycji
  const chars = [...vin].map((char, index) => {
    const cls = index < 3 ? "is-wmi" : index === 9 ? "is-year" : "";
    return `<span class="${cls}">${char}<small>${index + 1}</small></span>`;
  }).join("");

  const modelCell = decoded.modelCode
    ? (decoded.modelName
        ? `<b>${decoded.modelName}</b> <span class="mono muted">kod ${decoded.modelCode}</span>`
        : `<span class="mono">kod ${decoded.modelCode}</span> <span class="muted">– potwierdzimy telefonicznie</span>`)
    : `<span class="muted">Dokładny model potwierdzimy w katalogu producenta</span>`;

  const checkCell = decoded.checkOk
    ? `<span class="status status--ok">Zgodna (${decoded.checkDigit})</span>`
    : `<span class="status status--warn">Brak lub niezgodna</span> <span class="muted">– typowe w autach europejskich</span>`;

  const matchLabel = {
    model: "Sugestia na podstawie kodu modelu z VIN",
    make: "Sugestia na podstawie marki i rocznika",
    none: "Wyniki",
  }[match.level];

  return `
    <div class="two-col">
      <!-- Odczyt numeru -->
      <div class="panel">
        <span class="eyebrow">Odczyt numeru VIN</span>
        <div class="vin-chars mono" aria-label="Znaki VIN">${chars}</div>
        <div class="kv">
          <div>Producent</div>      <div><b>${decoded.make || "Nieznany kod " + decoded.wmi}</b> <span class="mono muted">${decoded.wmi}</span></div>
          <div>Kraj produkcji</div> <div>${decoded.country || "—"}</div>
          <div>Rok modelowy</div>   <div>${decoded.year ? `<b>${decoded.year}</b> <span class="muted">(10. znak „${vin[9]}”)</span>` : "—"}</div>
          <div>Model</div>          <div>${modelCell}</div>
          <div>Cyfra kontrolna</div><div>${checkCell}</div>
          <div>Numer seryjny</div>  <div class="mono">${decoded.serial}</div>
        </div>
      </div>

      <!-- Zapytanie o część -->
      <div class="panel stack">
        <span class="eyebrow">Nie ma tego, czego szukasz?</span>
        <h3>Zapytaj o część z tym VIN</h3>
        <p class="panel__text">W wersji demonstracyjnej formularz niczego nie wysyła – nikt nie otrzyma zapytania.</p>
        <form class="stack" id="askForm">
          <div class="field">
            <label for="askPart">Jakiej części szukasz?</label>
            <input class="input" id="askPart" required placeholder="np. lewy reflektor, ksenon">
          </div>
          <div class="two">
            <div class="field"><label for="askName">Imię</label><input class="input" id="askName" required></div>
            <div class="field"><label for="askPhone">Telefon</label><input class="input" id="askPhone" required inputmode="tel" placeholder="600 000 000"></div>
          </div>
          <button class="btn btn--red" type="submit">Symuluj zapytanie</button>
          <div id="askResult" aria-live="polite"></div>
        </form>
      </div>
    </div>

    <!-- Sugerowane części z katalogu demo -->
    <div class="vin-results">
      <div class="sec-head">
        <div>
          <span class="eyebrow">${matchLabel}</span>
          <h2>${match.list.length > 0 ? `Sugerowane części z katalogu demo: ${match.list.length}` : "Brak części w katalogu demo"}</h2>
        </div>
      </div>
      ${match.list.length > 0 ? `
        <div class="notice notice--demo vin-note">
          To nie jest potwierdzone dopasowanie do Twojego auta. Zgodność części trzeba potwierdzić po numerze OE.
        </div>` : ""}
      ${match.list.length > 0 ? partGrid(match.list, state.cart) : `
        <div class="empty">
          <p class="muted">W katalogu demo nie ma części do ${decoded.make || "tego auta"}.
          Katalog w wersji demonstracyjnej zawiera tylko przykładowe oferty.</p>
        </div>`}
    </div>`;
}

/** Legenda pokazywana, zanim ktoś wpisze VIN. */
function vinLegend() {
  return `
    <div class="sec-head sec-head--center">
      <span class="eyebrow">Co oznaczają znaki</span>
      <h2>Budowa numeru VIN</h2>
    </div>
    <div class="vin-legend">
      <div><b>ZNAKI 1–3</b><h3>Producent</h3><p>Kod WMI, np. WVW to Volkswagen, TMB to Skoda.</p></div>
      <div><b>ZNAKI 4–8</b><h3>Opis pojazdu</h3><p>W autach grupy VW znaki 7–8 to kod modelu, np. 1K.</p></div>
      <div><b>ZNAK 9</b><h3>Cyfra kontrolna</h3><p>Obowiązkowa w USA, w Europie często jej brak.</p></div>
      <div><b>ZNAK 10</b><h3>Rok modelowy</h3><p>Np. 8 to 2008, B to 2011, R to 2024.</p></div>
      <div><b>ZNAKI 12–17</b><h3>Numer seryjny</h3><p>Indywidualny numer egzemplarza.</p></div>
    </div>`;
}

function vinView(state) {
  const vin = state.vin;
  let content = vinLegend();

  if (vin) {
    const decoded = decodeVin(vin);
    content = decoded.errors.length > 0
      ? `<div class="panel panel--error">
           <b>Ten numer VIN wymaga poprawki.</b>
           <ul class="clean">${decoded.errors.map((error) => `<li>${error}</li>`).join("")}</ul>
         </div>`
      : vinResult(decoded, state);
  }

  return `
    <section class="page-head">
      <div class="wrap">
        <span class="eyebrow">Wyszukiwarka VIN – opcja pomocnicza</span>
        <h1 tabindex="-1">Odczytaj numer VIN</h1>
        <p>Wpisz numer VIN z pola E dowodu rejestracyjnego lub z tabliczki pod przednią szybą.
           Odczytamy producenta, rok modelowy i model, a potem pokażemy sugerowane części z katalogu demo.
           Zgodność części trzeba potwierdzić po numerze OE.</p>

        <form class="vin-form" id="vinForm">
          <input class="input vin-input" id="vinMain" maxlength="20" autocomplete="off" spellcheck="false"
                 placeholder="WVWZZZ1KZ8W000000" value="${escapeHtml(vin)}" aria-label="Numer VIN">
          <button class="btn btn--red" type="submit">Sprawdź VIN</button>
        </form>

        <p class="hint vin-examples">
          Przykłady:
          <button type="button" data-example-vin="WVWZZZ1KZ8W123456">Golf V 2008</button> ·
          <button type="button" data-example-vin="TMBZZZ1Z77B012345">Octavia II 2007</button> ·
          <button type="button" data-example-vin="VF1BZ0B0H44551234">Renault</button>
        </p>
      </div>
    </section>

    <section class="section">
      <div class="wrap">${content}</div>
    </section>`;
}


/* ============================================================
   Widok: kasacja pojazdów
   ============================================================ */

function scrapView() {
  return `
    ${pageHead(
      "Stacja demontażu pojazdów",
      "Kasacja pojazdów",
      "Samochody osobowe, ciężarowe, autobusy i maszyny rolnicze. Odbieramy pojazd, zajmujemy się formalnościami i wystawiamy zaświadczenie o demontażu potrzebne do wyrejestrowania."
    )}

    <section class="section">
      <div class="wrap two-col">

        <!-- Formularz wyceny -->
        <div class="panel stack">
          <span class="eyebrow">Bezpłatna wycena</span>
          <h2>Wyceń auto do kasacji</h2>
          <form class="stack" id="scrapForm">
            <div class="two">
              <div class="field"><label for="scrapCar">Marka i model</label><input class="input" id="scrapCar" required placeholder="np. Opel Astra"></div>
              <div class="field"><label for="scrapYear">Rok produkcji</label><input class="input" id="scrapYear" inputmode="numeric" placeholder="2004"></div>
            </div>
            <div class="two">
              <div class="field">
                <label for="scrapType">Rodzaj pojazdu</label>
                <select class="input" id="scrapType">
                  <option>Samochód osobowy</option>
                  <option>Samochód ciężarowy / dostawczy</option>
                  <option>Autobus</option>
                  <option>Maszyna rolnicza</option>
                </select>
              </div>
              <div class="field">
                <label for="scrapCondition">Stan</label>
                <select class="input" id="scrapCondition">
                  <option>Na chodzie</option>
                  <option>Uszkodzony / nie odpala</option>
                  <option>Powypadkowy</option>
                  <option>Niekompletny</option>
                </select>
              </div>
            </div>
            <div class="two">
              <div class="field"><label for="scrapCity">Miejscowość odbioru</label><input class="input" id="scrapCity" required placeholder="np. Rzeszów"></div>
              <div class="field"><label for="scrapPhone">Telefon</label><input class="input" id="scrapPhone" required inputmode="tel"></div>
            </div>
            <p class="panel__text">W wersji demonstracyjnej formularz niczego nie wysyła – nikt nie otrzyma prośby o wycenę.</p>
            <button class="btn btn--red" type="submit">Symuluj prośbę o wycenę</button>
            <div id="scrapResult" aria-live="polite"></div>
          </form>
        </div>

        <!-- Dokumenty i kontakt -->
        <div class="panel stack">
          <span class="eyebrow">Potrzebne dokumenty</span>
          <ul class="clean">
            <li>Dowód rejestracyjny</li>
            <li>Karta pojazdu, jeśli była wydana</li>
            <li>Dowód osobisty właściciela</li>
            <li>Tablice rejestracyjne</li>
          </ul>
          <span class="eyebrow">Telefon w sprawie kasacji</span>
          <div class="big-number">797 807 809</div>
          <p class="panel__text">Po demontażu auto trafia do naszego sklepu jako dawca części.</p>
        </div>

      </div>
    </section>`;
}


/* ============================================================
   Widok: kontakt
   ============================================================ */

function contactView() {
  const contactCard = (label, number, extra = "") => `
    <div class="contact-card">
      <span class="eyebrow">${label}</span>
      <div class="big-number">${number}</div>
      ${extra}
      <button class="copy" data-copy="${number}">Kopiuj numer</button>
    </div>`;

  return `
    ${pageHead("Skontaktuj się", "Kontakt", "Dane kontaktowe zgodne z kasacjahajder.pl.")}

    <section class="section">
      <div class="wrap">
        <div class="contact-grid">
          ${contactCard("Sprzedaż części", "666 285 795")}
          ${contactCard("Kasacja pojazdów", "797 807 809")}
          ${contactCard("Telefon ogólny", "697 020 093", `<div>hajder@wp.pl</div>`)}
        </div>

        <div class="two-col contact-more">
          <div class="panel stack">
            <span class="eyebrow">Adres placu i magazynu</span>
            <h3>Wólka Sokołowska 237<br>36-050 Sokołów Małopolski</h3>
            <p class="panel__text">Powiat rzeszowski, woj. podkarpackie.</p>
            <a class="btn btn--dark" style="align-self: flex-start" target="_blank" rel="noopener"
               href="https://www.google.com/maps/search/?api=1&query=W%C3%B3lka+Soko%C5%82owska+237">
              Otwórz w Mapach Google
            </a>
          </div>

          <div class="panel stack">
            <span class="eyebrow">Zasady sklepu</span>
            <ul class="clean">
              <li>14-dniowa gwarancja rozruchowa na wszystkie części.</li>
              <li>Zwrot w ciągu 14 dni przy zakupie na odległość.</li>
            </ul>
          </div>
        </div>
      </div>
    </section>`;
}


/* ============================================================
   Widok: zamówienie
   ============================================================ */

function checkoutView(state) {
  // Po złożeniu zamówienia
  if (state.simulationDone) {
    return `
      <section class="section">
        <div class="wrap" style="max-width: 720px">
          <div class="panel stack">
            <span class="eyebrow">Wersja demonstracyjna</span>
            <h1 class="h-page" tabindex="-1">Symulacja zakończona</h1>
            <div class="notice notice--demo">
              <b>Symulacja zakończona. Nie złożono zamówienia ani nie pobrano płatności.</b>
              Wpisane dane nie zostały nigdzie wysłane.
            </div>
            <a class="btn btn--red" style="align-self: flex-start" href="${shopHash()}">Wróć do katalogu</a>
          </div>
        </div>
      </section>`;
  }

  const items = state.cart.map((code) => PARTS.find((part) => part.code === code));

  // Pusty koszyk
  if (items.length === 0) {
    return `
      <section class="section">
        <div class="wrap">
          <div class="empty">
            <h1 class="h-page" tabindex="-1">Koszyk jest pusty</h1>
            <p class="muted">Dodaj części ze sklepu albo wyszukaj je po numerze VIN.</p>
            <a class="btn btn--red" href="${shopHash()}">Przejdź do katalogu</a>
          </div>
        </div>
      </section>`;
  }

  const needsPallet = items.some((part) => part.shipping === "paleta");
  const subtotal = items.reduce((sum, part) => sum + part.price, 0);

  const shippingOptions = needsPallet
    ? `<label class="chk"><input type="radio" name="shipping" value="180"> Paleta (silnik, skrzynia, drzwi)<span class="n">180 zł</span></label>`
    : `<label class="chk"><input type="radio" name="shipping" value="25"> Kurier DPD<span class="n">25 zł</span></label>
       <label class="chk"><input type="radio" name="shipping" value="18"> Paczkomat InPost<span class="n">18 zł</span></label>`;

  return `
    <section class="section">
      <div class="wrap">
        <div class="sec-head">
          <div><span class="eyebrow">Zamówienie (symulacja)</span><h1 class="h-page" tabindex="-1">Dostawa i płatność</h1></div>
        </div>

        <div class="notice notice--demo" style="margin-bottom: 24px">
          <b>Demo:</b> dane, ceny i zdjęcia są przykładowe. Po kliknięciu „Symuluj zamówienie” nic nie zostaje wysłane i nie jest pobierana płatność. Nie wpisuj prawdziwych danych.
          <div style="margin-top: 10px">
            <button class="btn btn--line" type="button" data-test-data>Użyj danych testowych</button>
          </div>
        </div>

        <form class="two-col" id="checkoutForm">
          <!-- Dane klienta -->
          <div class="panel stack">
            <div class="two">
              <div class="field"><label for="orderName">Imię i nazwisko</label><input class="input" id="orderName" required></div>
              <div class="field"><label for="orderPhone">Telefon</label><input class="input" id="orderPhone" required inputmode="tel"></div>
            </div>
            <div class="field"><label for="orderEmail">E-mail</label><input class="input" id="orderEmail" type="email" required></div>
            <div class="field"><label for="orderAddress">Adres dostawy</label><input class="input" id="orderAddress" placeholder="Ulica, numer, kod, miejscowość"></div>
            <div class="field">
              <label for="orderVin">VIN auta (sprawdzimy dopasowanie przed wysyłką)</label>
              <input class="input vin-input" id="orderVin" maxlength="17" value="${escapeHtml(state.vin)}">
            </div>

            <div class="filters__group">
              <h4>Dostawa (przykładowe opcje)</h4>
              <label class="chk"><input type="radio" name="shipping" value="0" checked> Odbiór osobisty – Wólka Sokołowska<span class="n">0 zł</span></label>
              ${shippingOptions}
            </div>

            <div class="filters__group">
              <h4>Płatność (nie jest pobierana)</h4>
              <label class="chk"><input type="radio" name="payment" checked> Przelew tradycyjny</label>
              <label class="chk"><input type="radio" name="payment"> Szybki przelew / BLIK</label>
              <label class="chk"><input type="radio" name="payment"> Za pobraniem (+12 zł)</label>
            </div>

            <label class="chk"><input type="checkbox" id="orderInvoice"> Chcę fakturę VAT</label>
          </div>

          <!-- Podsumowanie -->
          <div class="panel stack">
            <h4>Podsumowanie</h4>
            ${items.map((part) => `
              <div class="line">
                ${partPhoto(part, "thumb")}
                <div><b>${escapeHtml(part.name)}</b><small class="mono">${part.code} · OE ${part.oe}</small></div>
                <span>${formatPrice(part.price)}</span>
              </div>`).join("")}

            <div class="totals totals--plain">
              <div class="totals__row"><span>Części</span><span>${formatPrice(subtotal)}</span></div>
              <div class="totals__row"><span>Dostawa</span><span id="shippingCost">0 zł</span></div>
              <div class="totals__row">
                <span class="totals__label">Razem</span>
                <span class="price" id="orderTotal" data-subtotal="${subtotal}">${formatPrice(subtotal)}</span>
              </div>
            </div>

            <button class="btn btn--red" type="submit">Symuluj zamówienie</button>
            <p class="panel__text">Każda część ma 14 dni gwarancji rozruchowej. Przed wysyłką sprawdzimy dopasowanie po VIN.</p>
          </div>
        </form>
      </div>
    </section>`;
}


/* ============================================================
   Nakładki: koszyk i szczegóły części
   ============================================================ */

function cartDrawer(state) {
  const items = state.cart.map((code) => PARTS.find((part) => part.code === code));
  const total = items.reduce((sum, part) => sum + part.price, 0);

  const lines = items.length > 0
    ? items.map((part) => `
        <div class="line">
          ${partPhoto(part, "thumb")}
          <div>
            <b><a href="${partHash(part.code)}">${escapeHtml(part.name)}</a></b>
            <small>${part.donor.make} ${part.donor.model} · <span class="mono">${part.code}</span></small><br>
            <button class="line__remove" data-remove="${part.code}" aria-label="Usuń z koszyka: ${escapeHtml(part.name)}">Usuń</button>
          </div>
          <span>${formatPrice(part.price)}</span>
        </div>`).join("")
    : `<p class="muted">Koszyk jest pusty. Wyszukaj część po nazwie lub numerze OE.</p>`;

  return `
    <div class="scrim" data-close></div>
    <aside class="drawer" role="dialog" aria-modal="true" aria-label="Koszyk">
      <header class="drawer__head">
        <h2>Koszyk</h2>
        <button class="close" data-close aria-label="Zamknij koszyk">×</button>
      </header>
      <div class="drawer__lines">${lines}</div>
      <div class="totals">
        <div class="totals__row"><span>Razem</span><b class="price">${formatPrice(total)}</b></div>
        <button class="btn btn--red" data-checkout ${items.length > 0 ? "" : "disabled"}>Przejdź do zamówienia</button>
        <button class="btn btn--line" data-close>Kontynuuj zakupy</button>
      </div>
    </aside>`;
}
