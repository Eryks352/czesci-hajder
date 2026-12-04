# Części Hajder – demo sklepu

Demo sklepu z używanymi częściami jednej stacji demontażu pojazdów: **Hajder**, Wólka Sokołowska.

> **Wersja demonstracyjna.** Oferty, stan, ceny i dostępność są przykładowe. Formularze (zamówienie, zapytanie, wycena) niczego nie wysyłają – zamówienie jest tylko symulacją (przycisk „Symuluj zamówienie”, dane testowe jednym kliknięciem). Wyniki wyszukiwarki VIN to sugestie z katalogu demo, zgodność trzeba potwierdzić po numerze OE.

## Funkcje

- wyszukiwanie po nazwie części lub numerze **OE** (spacje, myślniki i kropki nie mają znaczenia: `3C0 941 752 J` = `3C0941752J`)
- „Wybierz auto” (marka, model) i pomocniczo wyszukiwarka **VIN**
- katalog z filtrami (kategoria, marka, model, stan, cena), sortowaniem i licznikiem wyników; na telefonie filtry w panelu
- karta części pod własnym adresem, np. `index.html#/czesc/HJ-26-1230` – działa po odświeżeniu i na GitHub Pages
- powrót z karty do wyników zachowuje wyszukiwanie, filtry i pozycję przewijania
- koszyk i symulacja zamówienia bez wysyłania danych
- podstrony: kasacja pojazdów, kontakt

## Adresy podstron

```
#/                       start
#/sklep?q=…&kat=…&marka=…&model=…&stan=…&cena=…&sort=…
#/czesc/<kod oferty>     karta części
#/vin?v=<VIN>            wyszukiwarka VIN
#/kasacja  #/kontakt  #/zamowienie
```

## Zdjęcia

W sklepie pokazujemy **wyłącznie zdjęcia konkretnego egzemplarza** dostarczone lub zatwierdzone przez Hajdera
(cała część, etykieta OE, mocowania, ewentualne uszkodzenia). Bez zdjęć poglądowych, generowanych ani z innych sklepów.
Część bez zdjęć ma neutralne „Brak zdjęcia egzemplarza”. Zdjęcia dodaje się w `js/data.js` (`PART_PHOTOS`, `STATION_PHOTOS`).

## Struktura

```
index.html        – szkielet strony (pasek demo, nagłówek, stopka)
css/style.css     – style
js/data.js        – dane: auta-dawcy, części, zdjęcia egzemplarzy, normalizacja tekstu
js/vin.js         – dekoder numeru VIN
js/templates.js   – szablony HTML widoków i adresy podstron
js/app.js         – stan, adresy (routing), wyszukiwanie, obsługa zdarzeń
```

## Uruchomienie

Otwórz `index.html` w przeglądarce – nie trzeba nic instalować.
