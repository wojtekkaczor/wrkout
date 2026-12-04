# 04 · UX i UI

## 1. Zasady

1. **Jeden ekran, jedna rzecz.** „Dziś” pokazuje dzisiejszy trening. Sesja pokazuje serie. Reszta jest schowana o jedno dotknięcie dalej.
2. **Potwierdzaj, nie wpisuj.** Pola są wypełnione receptą. Najczęstsza akcja to jedno dotknięcie.
3. **Kciuk rządzi.** Główne akcje leżą w dolnej połowie ekranu. Elementy dotykowe mają co najmniej 48 px.
4. **Liczby są duże.** Ciężar i powtórzenia to największy tekst na ekranie sesji.
5. **Nic nie blokuje treningu.** Pytania (samopoczucie, RPE) można pominąć. Brak sieci, brak AI i brak akceptacji propozycji nie zatrzymują sesji.
6. **Szczegóły na żądanie.** Uzasadnienia, historia i ustawienia ćwiczenia otwierają się w panelu dolnym, bez opuszczania sesji.
7. **Spokojny interfejs.** Bez animacji ozdobnych, konfetti i powiadomień motywacyjnych. Rekord jest zaznaczony małym znacznikiem.
8. **Dziennik, nie stoper.** Aplikacja nie ma timera przerw ani stopera; czas odmierza zegarek. Ten sam ekran służy do odhaczania serii między seriami i do wpisania całego treningu po fakcie.

## 2. Nawigacja

Cztery zakładki na dole ekranu:

| Zakładka | Zawartość |
|---|---|
| **Dziś** | Dzisiejsza sesja lub sesje, pasek tygodnia, zaległe, oczekujące propozycje, co jutro |
| **Plan** | Bieżący tydzień i kolejne, widok bloku, edycja szkieletu, pauza, trener |
| **Postępy** | Historia, wykresy siły i biegania, rekordy |
| **Profil** | Cele, dostępność, sprzęt, biblioteka ćwiczeń, integracje, dane, ustawienia |

Sesja (siłowa lub biegowa) otwiera się na pełnym ekranie, bez zakładek. Edycje i szczegóły otwierają się w panelach dolnych.

## 3. Ekrany

### 3.1 Dziś

```
┌────────────────────────────────┐
│ Środa, 18 listopada         ◌  │  ◌ stan synchronizacji
│ Blok 2 · tydzień 3 z 5         │
│                                │
│ ┌────────────────────────────┐ │
│ │ DÓŁ A              ~60 min │ │
│ │ Przysiad ze sztangą        │ │
│ │ Martwy ciąg rumuński       │ │
│ │ + 4 ćwiczenia              │ │
│ │                            │ │
│ │ [        ZACZNIJ         ] │ │
│ └────────────────────────────┘ │
│                                │
│  Pn   Wt   Śr   Cz   Pt  So  Nd│
│  ✓✓   ·    ●    SB   S   ·   B │
│                                │
│ Jutro · Góra B + bieg 6 km     │
│                                │
│  Dziś    Plan   Postępy  Profil│
└────────────────────────────────┘
```

Warianty:

- **Dwie sesje dziś:** dwie karty w kolejności zalecanej przez silnik.
- **Dzień wolny:** „Dziś wolne” i karta najbliższej sesji z akcją „Zrób dziś”.
- **Zaległa sesja:** mała karta nad główną: „Zaległe: Dół A (poniedziałek)” z akcjami „Wpisz” (trening już zrobiony), „Zrób dziś” i „Pomiń”.
- **Sesja w toku:** karta zmienia się w „Kontynuuj · 3 z 7 ćwiczeń”.
- **Zaimportowany bieg:** karta „Bieg 8,2 km · 45:10 · pasuje do: Bieg spokojny” z akcją „Potwierdź”.
- **Propozycja do rozpatrzenia:** jeden wiersz „Propozycja kolejnego bloku” prowadzący do ekranu propozycji.

Pasek tygodnia: litera oznacza rodzaj (S = siła, B = bieg; dwie litery to dwie sesje), ✓ = wykonane, ● = dziś, · = wolne, przekreślenie = pominięte. Dotknięcie dnia pokazuje jego sesje.

### 3.2 Samopoczucie (panel przed sesją)

```
┌────────────────────────────────┐
│ Jak się dziś czujesz?          │
│                                │
│   1     2     3     4     5    │
│  źle  słabo  ok dobrze świetnie│
│                                │
│ Coś jeszcze? (opcjonalnie)     │
│ [słaby sen] [zakwasy nóg]      │
│ [zakwasy góry] [ból] [choroba] │
│                                │
│ Pomiń                          │
└────────────────────────────────┘
```

Dotknięcie oceny 4 lub 5 od razu otwiera sesję. Przy ocenie 1–3 panel pokazuje, co się zmieni, z akcjami „Zastosuj”, „Trenuję normalnie” i „Przenieś trening”.

Panel pojawia się tylko przy rozpoczynaniu dzisiejszej sesji. Przy wpisywaniu treningu po fakcie jest pomijany.

### 3.3 Sesja siłowa

```
┌────────────────────────────────┐
│ ←  Góra A · dziś             ⋯ │
│                                │
│ 1  Wyciskanie na ławce       ⋯ │
│    Ostatnio: 80 × 9, 9, 8      │
│    Cel: zapas 2 · Dlaczego?    │
│  ┌────┬────────┬───────┬─────┐ │
│  │ 1  │ 80 kg  │  10   │  ✓  │ │
│  │ 2  │ 80 kg  │  10   │  ✓  │ │
│  │ 3  │ 80 kg  │  10   │  ○  │ │
│  └────┴────────┴───────┴─────┘ │
│  + seria      ✓ wszystkie serie│
│                                │
│ 2  Wiosłowanie sztangą       ⋯ │
│    Ostatnio: 70 × 12, 11, 10   │
│  ┌────┬────────┬───────┬─────┐ │
│  │ 1  │ 70 kg  │  12   │  ○  │ │
│  ...                           │
│                                │
│ [          ZAKOŃCZ           ] │
└────────────────────────────────┘
```

Zachowanie:

- **Dotknięcie ○** zapisuje serię z widocznymi wartościami i zamienia znacznik na ✓.
- **„✓ wszystkie serie”** odhacza całe ćwiczenie zgodnie z receptą.
- **„Wszystko zgodnie z planem”**: przycisk pod nagłówkiem, widoczny, dopóki żadna seria nie jest odhaczona. Odhacza całą sesję; potem wystarczy poprawić serie, które poszły inaczej.
- **Dotknięcie ciężaru lub powtórzeń** otwiera panel edycji serii (§3.4).
- **Dotknięcie ✓** cofa odhaczenie.
- **Menu ćwiczenia (⋯):** Zamień, Historia, Notatka, Ustawienia ćwiczenia, Usuń z sesji, Przesuń.
- **Menu sesji (⋯):** Zmień datę treningu, Dodaj ćwiczenie, Zmień kolejność, Odrzuć sesję.
- **Kalibracja:** zamiast ciężaru pole „Dobierz” z podpowiedzią zakresu; po pierwszej serii pojawia się sugestia na kolejne.
- Bieżące ćwiczenie jest rozwinięte, wykonane zwijają się do jednej linii z wynikiem.
- Wyjście z sesji (←) niczego nie traci; można wrócić za godzinę albo wieczorem.
- Aplikacja nie odmierza przerw ani czasu treningu. Sesję można wypełniać na bieżąco między seriami albo w całości po treningu; nagłówek pokazuje datę treningu.

### 3.4 Edycja serii (panel dolny)

```
┌────────────────────────────────┐
│ Wyciskanie na ławce · seria 3  │
│                                │
│ Ciężar                         │
│  [ −2,5 ]     82,5 kg  [ +2,5 ]│
│                                │
│ Powtórzenia                    │
│  [  −1  ]       9      [  +1  ]│
│                                │
│ Zapas (RIR)                    │
│  [0] [1] [2] [3] [4+]          │
│                                │
│ ☑ Ten ciężar do końca ćwiczenia│
│ [          ZAPISZ ✓          ] │
└────────────────────────────────┘
```

Dotknięcie liczby otwiera klawiaturę numeryczną. „Zapisz” odhacza serię. Krok ciężaru równa się skokowi obciążenia ćwiczenia.

Zapas (RIR) podaje się raz dla ćwiczenia, pod ostatnią serią; w panelu serii jest opcjonalny. Tempo (np. 3010) jest pokazane przy nazwie ćwiczenia, jeśli sesja je zadaje. Serie jednego ćwiczenia mogą mieć różne ciężary. Ćwiczenia jednostronne pokazują powtórzenia „na stronę”, a ćwiczenia na czas sekundy zamiast powtórzeń.

### 3.5 Zamiana ćwiczenia (panel dolny)

Lista zamienników posortowana według dopasowania: ta sama rola i partia, zgodny sprzęt, bez wykluczonych. Przy każdym wynik z ostatniego wykonania, jeśli istnieje. Na dole wyszukiwarka całej biblioteki i „Nowe ćwiczenie”. Po wyborze pytanie: **Tylko dziś** / **Na stałe w planie**.

### 3.6 Raport z treningu

```
┌────────────────────────────────┐
│ Jak ciężko było?               │
│  1 2 3 4 5 6 7 8 9 10          │
│                                │
│ Notatka (opcjonalnie)          │
│ [                            ] │
│                                │
│ [          ZAPISZ            ] │
└────────────────────────────────┘
```

Po zapisie krótkie podsumowanie: liczba serii, rekordy, zmiana względem poprzedniego razu, zapowiedź kolejnej sesji. Jedno dotknięcie wraca do „Dziś”.

### 3.7 Sesja biegowa

```
┌────────────────────────────────┐
│ ←  Interwały              ⋯    │
│                                │
│ 9,5 km · ok. 55 min            │
│                                │
│ 1. Rozgrzewka 15 min           │
│    spokojnie 6:20–6:57 /km     │
│ 2. 5 × 3 min                   │
│    4:46–4:56 /km               │
│    przerwa 2 min truchtu       │
│ 3. Schłodzenie 10 min          │
│                                │
│ Dlaczego?                      │
│                                │
│ [     WPISZ WYNIK RĘCZNIE    ] │
│ Czekam na import z zegarka…    │
└────────────────────────────────┘
```

Po biegu:

- **Import automatyczny:** karta na „Dziś” z dopasowaną aktywnością. „Potwierdź” → wybór RPE (1–10) → gotowe. „To nie ten bieg” pozwala przypisać inną jednostkę albo zapisać jako bieg spoza planu.
- **Wpis ręczny:** dystans, czas, RPE; opcjonalnie średnie tętno i notatka. Tempo liczy się samo. Dla akcentów dodatkowe pytanie „Zrobione zgodnie z planem?” (tak / skrócone / przerwane).
- **Plik:** „Importuj plik” w menu (FIT, GPX, TCX).

### 3.8 Plan

```
┌────────────────────────────────┐
│ Plan                 Blok ▾  ⋯ │
│ Blok 2 · tydzień 3 z 5         │
│ ‹  17–23 listopada  ›          │
│                                │
│ Pn ✓ Góra A             64 min │
│    ✓ Interwały 9,5 km          │
│ Wt   —                         │
│ Śr ● Dół A             ~60 min │
│ Cz   Góra B            ~65 min │
│      Bieg spokojny 6 km        │
│ Pt   Dół B             ~60 min │
│ So   —                         │
│ Nd   Bieg długi 14 km          │
│                                │
│ Bieganie: 29,5 km (+7%)        │
│                                │
│ [ Zapytaj trenera ]            │
└────────────────────────────────┘
```

- Dotknięcie sesji otwiera podgląd z receptą i akcjami: Edytuj, Przenieś, Zrób dziś, Pomiń.
- Przytrzymanie i przeciągnięcie przenosi sesję na inny dzień.
- Strzałki przełączają tygodnie. Przyszłe tygodnie pokazują wartości przewidywane.
- **Blok ▾** otwiera widok bloku: tygodnie, deload, planowany kilometraż, serie na partię, edycja szkieletu.
- Menu (⋯): Pauza planu, Potrzebuję luzu (deload teraz), Historia zmian, Cofnij ostatnią zmianę.

### 3.9 Edycja sesji w planie

Lista slotów z uchwytami do zmiany kolejności. Każdy slot: ćwiczenie, serie (±), zakres powtórzeń (wybór z listy typowych zakresów lub własny), kłódka (przypięcie ćwiczenia). Przyciski: Dodaj ćwiczenie, Usuń sesję. Na górze przełącznik **Tylko ten tydzień / Na stałe**.

Gdy zmiana przekracza limit walidatora, pod polem pojawia się jednozdaniowe ostrzeżenie. Zapis nie jest blokowany.

### 3.10 Propozycja zmian

Wspólny ekran dla propozycji silnika i trenera AI.

```
┌────────────────────────────────┐
│ ←  Propozycja: blok 3          │
│                                │
│ Dobry blok: wyciskanie +5 kg,  │
│ kilometraż 30 → 37 km.         │
│                                │
│ ☑ Góra A: wznosy bokiem        │
│   hantle → wyciąg              │
│   Bez postępu od 3 treningów   │
│ ☑ Barki: +2 serie w tygodniu   │
│   Partia priorytetowa          │
│ ☑ Bieganie: start od 34 km     │
│ ☐ Blok dłuższy o tydzień       │
│   Brak oznak zmęczenia         │
│                                │
│ [     PRZYJMIJ ZAZNACZONE    ] │
│ Odrzuć wszystko                │
└────────────────────────────────┘
```

Każda zmiana ma własny znacznik wyboru i jednozdaniowy powód. Zmiany zablokowane przez walidator są wyszarzone, z podaną przyczyną.

### 3.11 Trener (panel z zakładki Plan)

Pole tekstowe „Co chcesz zmienić?” z przykładami podpowiedzi („Przenieś czwartek”, „Boli mnie bark”, „W przyszłym tygodniu mam tylko hantle”). Odpowiedź to krótki tekst i, jeśli dotyczy, przycisk „Zobacz proponowane zmiany” prowadzący do ekranu propozycji. Pod polem lista wcześniejszych rozmów i podsumowań tygodnia. Bez sieci lub bez klucza AI panel pokazuje informację i nic poza tym.

### 3.12 Postępy

Cztery sekcje wybierane segmentem u góry:

- **Siła:** lista ćwiczeń z trendem e1RM (strzałka i wartość); dotknięcie otwiera wykres i wszystkie wykonania. Tygodniowe serie na partię.
- **Bieganie:** kilometraż tygodniowy (słupki), tempo biegów spokojnych, VDOT w czasie, aktualne tempa treningowe.
- **Raporty:** raport tygodnia (wykonane względem planu, serie na partię, rekordy, kilometraż, zmiana względem poprzedniego tygodnia) i raport bloku. Z włączonym trenerem AI raport tygodnia ma dodatkowo krótki komentarz.
- **Historia:** chronologiczna lista sesji; dotknięcie otwiera szczegóły z możliwością edycji. „Dodaj trening” pozwala wpisać sesję z dowolną datą.

### 3.13 Profil

Lista sekcji: Cele · Dostępność · Sprzęt i skoki obciążenia · Ograniczenia · Biblioteka ćwiczeń · Import biegów (integracje) · Trener AI (włącznik, limit, zużycie) · Dane (eksport, import, usuwanie) · Ustawienia (motyw, początek tygodnia) · O aplikacji (wersja, stan synchronizacji).

### 3.14 Start i wywiad

Aplikacja prowadzi nowego użytkownika do planu, zamiast pokazywać puste listy.

**Pierwsze uruchomienie.** Dopóki nie ma żadnego treningu ani planu, ekran „Dziś” to jedno zaproszenie: nagłówek „Zbudujmy Twój plan”, zdanie o tym, co się stanie (kilka pytań, około minuty, potem gotowy tydzień), jeden przycisk „Zaczynamy” oraz dwa ciche odnośniki: „Mam własny plan, ułożę treningi sam” i „Wczytaj kopię danych”. Nic więcej na tym ekranie nie konkuruje o uwagę.

**Wywiad.** Pełny ekran bez paska zakładek, jedno pytanie na ekran, pasek postępu, „Wstecz” i jeden przycisk „Dalej” przy kciuku. Odpowiedzi to duże pola wyboru z jednym zdaniem objaśnienia; rozsądna odpowiedź jest zaznaczona z góry, więc cały wywiad da się przejść samym „Dalej”.

| # | Pytanie | Odpowiedzi | Domyślnie |
|---|---|---|---|
| 1 | Na czym Ci zależy? | Sylwetka · Siła · Ogólna forma | Sylwetka |
| 2 | Jak długo trenujesz na siłowni? | Początkujący (do roku) · Średni (1–3 lata) · Zaawansowany (ponad 3 lata) | Średni |
| 3 | W które dni chcesz trenować siłowo? | Dni tygodnia, od 2 do 6 | Pn, Wt, Cz, Pt |
| 4 | Ile czasu masz na trening? | 45 · 60 · 75 · 90 min | 60 min |
| 5 | Gdzie trenujesz? | Siłownia · W domu (zaznacz: hantle i ławka, drążek) | Siłownia |
| 6 | Które partie są dla Ciebie najważniejsze? | Do trzech partii albo żadna | Żadna |
| 7 | Ile razy w tygodniu biegasz? | 0 · 1–2 · 3 · 4 lub więcej | 0 |

Wzorem są krótkie generatory planów (Hevy Trainer, Alpha Progression, MacroFactor): pytają o cel, staż, dni, czas i sprzęt, a podział wynika z liczby dni. Nie pytamy o wiek, wagę ani rekordy, bo aplikacja nie zgaduje ciężarów. Część biegowa wywiadu (poziom, kilometraż, cel) dojdzie z programowaniem biegów w M3; na razie liczba biegów zmniejsza objętość nóg.

**Twój plan.** Po ostatnim pytaniu od razu widać wynik: nazwa podziału, układ tygodnia, każda sesja z ćwiczeniami (serie × zakres) i szacowanym czasem oraz dwa–trzy zdania „Dlaczego taki plan” wynikające z odpowiedzi. Jeden przycisk „Zaczynam ten plan”; obok „Zmień odpowiedzi” i wybór początku (ten albo następny tydzień). Pod planem jedno zdanie o ciężarach: na pierwszym treningu dobierasz je sam, od drugiego prowadzi aplikacja.

Przyjęcie planu zapisuje sesje w „Moich treningach”, profil i pierwszy blok. Wszystko da się potem zmienić ręcznie: ćwiczenia, serie i zakresy w edycji treningu, dni i długość bloku w ustawieniach planu. Ułożenie planu od nowa (z ustawień planu) zastępuje sesje ułożone przez aplikację; własne treningi użytkownika i historia zostają.

**Użytkownik z własnymi treningami** (ułożonymi ręcznie albo z importu) widzi na „Dziś” zwykły dziennik i jedną kartę z propozycją: przejąć jego treningi do programowania (§3.16) albo ułożyć nowy plan z wywiadu.

### 3.15 Tryb dziennika (M1)

Do czasu włączenia programowania aplikacja działa jako dziennik. Różnice względem ekranów opisanych wyżej:

- **Dziś** zamiast dzisiejszej sesji z planu pokazuje listę „Moich treningów” (z informacją, kiedy ostatnio wykonany) oraz przyciski „Bieg” i „Inny trening”. Jedno dotknięcie otwiera sesję do wpisania. Pod spodem skrót tygodnia: liczba treningów, kilometraż, rekordy.
- **Plan** nazywa się w tym trybie **Treningi**: lista sesji do ułożenia i edycji (ćwiczenia, serie, zakresy, tempo). Start od gotowego szablonu podziału albo od pustej listy.
- **Zakończenie:** wpisywany trening ma status „w trakcie” i nie liczy się do historii ani raportów, dopóki nie zostanie zakończony raportem. Ekran „Dziś” pokazuje go jako „Kontynuuj”.
- **Sesja:** pola serii wypełnia wynik z poprzedniego razu. „✓ wszystkie serie” i „Wszystko zgodnie z planem” znaczą „jak ostatnio”. Nie ma pytania o samopoczucie ani „Dlaczego?”.
- **Postępy** działają w pełni: siła, bieganie (kilometraż, czas, tempo), raporty, historia, waga ciała.
- Przy pierwszym uruchomieniu zamiast kreatora jest jeden ekran: „Wybierz szablon” albo „Ułóż własne treningi”.

Przejście na programowanie (M2) nie zmienia sposobu wpisywania: te same ekrany dostają recepty i plan tygodnia.

### 3.16 Programowanie siły (M2)

- **Włączenie:** zakładka Treningi → „Włącz programowanie”. Jeden ekran: staż, treningi tygodnia (które z „Moich treningów” i w jaki dzień), długość bloku, początek (ten albo następny tydzień; domyślnie następny, gdy wybrane dni w tym tygodniu już minęły), podgląd pierwszego tygodnia z receptami, „Zaczynamy”. Do startu bloku ekran „Dziś” działa jak w dzienniku. Bez własnych treningów ekran proponuje gotowe zestawy. Część biegowa kreatora (§3.14) dochodzi w M3.
- **Ustawienia planu:** ten sam ekran po włączeniu. Zmiany dni, listy treningów i długości bloku obowiązują od razu. Tu też wyłącza się programowanie; aplikacja wraca wtedy do dziennika, a treningi i historia zostają.
- **Dziś:** dzisiejsza sesja z przyciskiem „Zacznij”; sesja w toku jako „Kontynuuj”; zaległa jako karta z akcjami „Wpisz” (z datą planową), „Zrób dziś” i „Pomiń”; w dzień wolny najbliższa sesja z „Zrób dziś”. Pod spodem pasek tygodnia i sekcja „Poza planem” (inny trening, bieg).
- **Plan:** zakładka Treningi zmienia nazwę na Plan. Na górze tydzień bloku dzień po dniu, ze strzałkami między tygodniami; niżej „Moje treningi”, czyli szkielet do edycji. Dotknięcie sesji otwiera panel z receptą i powodami oraz akcjami: Zacznij albo Zrób dziś, Wpisz z datą, Przenieś, Pomiń (z opcjonalnym powodem), Przywróć, Edytuj trening. Przenoszenie to wybór dnia w panelu, nie przeciąganie.
- **Sesja:** przy ćwiczeniu z receptą jest „Dlaczego?”, które rozwija jedno zdanie wyjaśnienia. Przy pierwszym wykonaniu ćwiczenia, gdy pierwsza seria wyjdzie poza zakres, pojawia się „Na kolejne serie: X kg” z przyciskiem „Ustaw”. Nadpisanie recepty to zwykła zmiana wartości serii.
- **Edycja treningu:** slot ma pole „Zapas” (docelowy RIR na koniec bloku). Stała liczba powtórzeń bez zapasu oznacza pracę stałą, o czym ekran informuje.
- Pytanie o samopoczucie przed sesją (§3.2) dochodzi w M3.

## 4. Kluczowe przepływy

| Przepływ | Kroki | Dotknięcia |
|---|---|---|
| Start dzisiejszej sesji | Otwórz aplikację → Zacznij → (ocena samopoczucia) | 2 |
| Seria zgodna z planem | ○ | 1 |
| Seria z innym ciężarem | dotknij ciężaru → ± → Zapisz | 3 |
| Całe ćwiczenie zgodnie z planem | ✓ wszystkie serie | 1 |
| Cały trening po fakcie, zgodnie z planem | Wpisz → Wszystko zgodnie z planem → Zakończ → RPE → Zapisz | 5 |
| Zamiana ćwiczenia | ⋯ → Zamień → wybór → Tylko dziś | 4 |
| Zakończenie sesji | Zakończ → RPE → Zapisz | 3 |
| Potwierdzenie zaimportowanego biegu | Potwierdź → RPE | 2 |
| Ręczny wpis biegu | Wpisz wynik → dystans, czas → RPE → Zapisz | 4 + wpisywanie |
| Przeniesienie sesji | Plan → przeciągnij sesję | 1 gest |
| Przyjęcie propozycji bloku | Dziś → Propozycja → Przyjmij | 3 |

## 5. Stany systemowe

| Stan | Zachowanie |
|---|---|
| Brak sieci | Aplikacja działa normalnie. Wskaźnik synchronizacji pokazuje „oczekuje”. Funkcje sieciowe (trener, import) pokazują jedną linię informacji |
| Błąd synchronizacji | Wskaźnik w stanie ostrzeżenia; szczegóły i „Spróbuj ponownie” w Profilu. Nigdy okno modalne |
| Wygasła sesja logowania | Dane lokalne dostępne; baner „Zaloguj się, aby synchronizować” |
| Nowa wersja aplikacji | Baner „Dostępna aktualizacja · Odśwież”; ukryty podczas trwającej sesji treningowej |
| Pusta historia | Krótka zachęta i przycisk do pierwszej sesji |
| Wygasający klucz integracji | Informacja w Profilu i na „Dziś” na 14 dni przed terminem |

## 6. System wizualny

Zasady obowiązują każdy ekran. Powstały po przeglądzie pierwszej wersji, w której wszystkie ekrany były stosem jednakowych obramowanych kart, i opierają się na wytycznych Apple HIG, Vercel Web Interface Guidelines oraz skillu „frontend-design” Anthropic.

### 6.1 Hierarchia

1. **Jeden element dominujący na ekranie** i najwyżej jedna wypełniona akcja główna. Po zmrużeniu oczu ma być widać: co tu jest najważniejsze, co drugie, jakie są grupy.
2. **Wyróżnia rozmiar, grubość i kolor tekstu, potem odstęp; ramka na końcu.** Wartość jest duża i jasna, jej etykieta mała i przygaszona („80 kg × 5” duże, „cel” małe).
3. **Każdy główny ekran ma inny element dominujący:**

| Ekran | Element dominujący | Reszta |
|---|---|---|
| Dziś | Jedna karta dzisiejszej sesji z przyciskiem „Zacznij” (albo zaproszenie do planu) | Pasek tygodnia, krótka lista „poza planem” |
| Sesja | Tabela serii; przyklejony nagłówek z postępem | Własna rama bez paska zakładek, akcja „Zakończ” na dole |
| Plan | Tydzień dzień po dniu ze statusami | Lista „Moje treningi” |
| Postępy | Liczba-nagłówek i wykres | Przełącznik widoku, listy |
| Profil | Zwykłe listy ustawień | — |
| Wywiad | Pytanie i odpowiedzi | Pasek postępu, „Dalej” |

### 6.2 Typografia

Czcionka systemowa, grubości 400, 600 i 700. Sześć ról, żadnych pośrednich rozmiarów:

| Rola | Rozmiar / grubość | Użycie |
|---|---|---|
| Liczba-bohater | 40 / 700, cyfry tabelaryczne | Najwyżej jedna na ekran i tylko tam, gdzie liczba jest treścią ekranu |
| Tytuł ekranu | 30 / 700 (24 na ekranach szczegółów) | Nagłówek ekranu |
| Nagłówek | 20 / 600 | Tytuł karty-bohatera, pytanie w panelu |
| Tekst | 17 / 400 albo 600 | Wiersze list, treść, przyciski |
| Tekst pomocniczy | 15 / 400 | Zdania objaśnień, wartości po prawej stronie wiersza |
| Podpis | 13 / 500 | Etykiety sekcji, metadane, nagłówki kolumn |

Liczby w seriach, tabelach i statystykach mają cyfry tabelaryczne, polski przecinek dziesiętny i jednostkę po spacji nierozdzielającej. Etykiety sekcji pisane są zwykłymi literami, bez wersalików.

### 6.3 Kolor

- **Trzy poziomy tekstu:** podstawowy (dane, tytuły), drugorzędny (objaśnienia; kontrast co najmniej 7:1), trzeciorzędny (metadane; co najmniej 4,5:1). Słabszy kolor tylko dla stanów nieaktywnych i linii.
- **Trzy powierzchnie:** tło, powierzchnia podniesiona (listy, karty), powierzchnia kontrolek (pola, przyciski drugorzędne). Poziom wyraża samo wypełnienie: bez ramki i bez cienia.
- **Akcent (niebieski)** tylko dla akcji głównej, bieżącego wyboru i dnia dzisiejszego. Nie służy dekoracji.
- **Kolory stanu:** zielony = wykonane, bursztynowy = zaległe, czerwony = usuwanie i błędy. Stan nigdy nie jest przekazywany samym kolorem; zawsze towarzyszy mu znak lub słowo.

### 6.4 Kontenery i odstępy

- **Lista grupowana** (wypełniona powierzchnia, wiersze rozdzielone cienką linią) dla jednorodnych wierszy: treningi, historia, ustawienia.
- **Karta** tylko dla samodzielnego obiektu, który różni się od sąsiadów: dzisiejsza sesja, zaproszenie do planu. Kart się nie zagnieżdża.
- **Bez kontenera:** tytuł ekranu, pasek tygodnia, wykresy, liczby-nagłówki.
- **Ramki** tylko jako linie między wierszami i obrys pól do wpisywania.
- **Etykieta sekcji** stoi nad grupą, poza powierzchnią.
- Odstępy co 4 px: 8–12 px wewnątrz grupy, 28 px między grupami, margines ekranu 16 px. Nad nagłówkiem jest więcej miejsca niż pod nim.

### 6.5 Akcje i dotyk

- Przycisk główny: wypełniony akcentem, pełna szerokość, 56 px, w dolnej części ekranu. Drugorzędny: wypełnienie powierzchni kontrolek, bez ramki. Trzeciorzędny: sam tekst w kolorze akcentu.
- Napis na przycisku mówi dokładnie, co się stanie („Zaczynam ten plan”, nie „OK”).
- Cel dotyku co najmniej 44 × 44 px; wiersz serii 56 px; rzadkie i niszczące akcje daleko od kciuka.
- Pola liczbowe mają tekst co najmniej 16 px, żeby iOS nie powiększał ekranu.

### 6.6 Stany puste, postęp, ruch

- Pusty ekran mówi, co się tu pojawi, i daje jedną akcję. Nie ma ekranów typu „Brak danych”.
- Postęp jest określony: „3 z 7 ćwiczeń” jako pasek w nagłówku sesji, kroki wywiadu jako segmenty.
- Ruch tylko w odpowiedzi na działanie (otwarcie panelu, odhaczenie serii), 150–250 ms, wyłączony przy systemowym ograniczeniu animacji. Odhaczenie serii potwierdza obraz: znacznik się wypełnia, wiersz przygasa.

### 6.7 Język

Polski, krótki, konkretny. Bez żargonu tam, gdzie jest polski odpowiednik („zapas” obok RIR, „wysiłek” obok RPE).
- **Formaty:** przecinek dziesiętny (82,5 kg), tempo jako 5:16 /km, czas jako 45:10, daty po polsku.

Komponenty bazowe: przycisk, karta, panel dolny, wiersz serii, krokowy selektor liczby (stepper), żeton wyboru (chip), pasek tygodnia, wiersz zmiany w propozycji, wykres liniowy i słupkowy, segment, baner.

## 7. Dostępność

- Kontrast tekstu co najmniej 4,5:1 w obu motywach.
- Wszystkie elementy interaktywne mają etykiety dla czytników ekranu.
- Rozmiar tekstu podąża za ustawieniem systemowym; układ wytrzymuje powiększenie do 130%.
- Pełna obsługa klawiaturą na komputerze.
