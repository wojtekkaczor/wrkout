# wrkout

Prywatna PWA do treningu hybrydowego (siła + bieganie) dla jednego użytkownika.

## Źródło prawdy

Specyfikacja w `docs/` (start: `docs/README.md`). Przed zmianą zachowania aplikacji przeczytaj właściwy dokument. Gdy decyzja się zmienia, najpierw zaktualizuj dokument, potem kod.

- Reguły treningowe: `docs/03-silnik-treningowy.md` (scenariusze S1–S19 są testami akceptacyjnymi silnika).
- Kształt danych i operacje na planie: `docs/06-model-danych.md`.
- Kolejność prac i kryteria ukończenia: `docs/09-plan-wdrozenia.md`.

## Konwencje

- Interfejs i dokumentacja po polsku; kod, identyfikatory i komunikaty commitów po angielsku.
- TypeScript w trybie ścisłym. Schematy Zod w `src/domain` są jedynym źródłem typów danych.
- `src/engine` to czyste funkcje: bez Reacta, Dexie, sieci i zegara systemowego („teraz” jest parametrem). Importuje tylko `src/domain` i `src/catalog`.
- `worker/` nie zawiera logiki treningowej; importuje tylko `src/domain`.
- Stałe silnika wyłącznie w `src/engine/config.ts`.
- Wartości pochodne (e1RM, VDOT, stagnacja, numer tygodnia bloku, status sesji planu) wylicza się z logów i bloku; nie zapisuje się ich jako stanu.
- Każda zmiana struktury planu przechodzi przez `PlanOp` i walidator.
- Dane w jednostkach podstawowych: kilogramy, metry, sekundy.

## Zasady produktu

Platforma docelowa: iPhone, PWA z ekranu głównego. Aplikacja jest planerem i dziennikiem, nie stoperem: nie ma timera przerw ani stopera (robi to zegarek Garmin), a wpis na bieżąco i po fakcie to ten sam ekran. Historię porządkuje data treningu, nie data wpisu. Stravy nie integrujemy.

Kolejność budowy: najpierw dziennik treningów i raporty postępów (M1, tryb dziennika), potem automatyczne programowanie (M2 siła, M3 bieganie i hybryda). Programowanie jest wymaganiem obowiązkowym, tylko późniejszym.

Wygląd: każdy ekran trzyma się systemu wizualnego z `docs/04-ux-ui.md` §6 (jeden element dominujący, role typograficzne, listy grupowane zamiast stosu kart, jedna akcja główna).

Prostota ma pierwszeństwo: seria zgodna z planem to jedno dotknięcie, aplikacja działa offline, nic nie blokuje treningu. Nowa funkcja, która dodaje ekran lub decyzję przy każdym treningu, wymaga uzasadnienia (zob. `docs/01-wizja-i-wymagania-biznesowe.md` §7).
