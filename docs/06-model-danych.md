# 06 · Model danych i synchronizacja

## 1. Zasady

1. **Wszystko jest dokumentem.** Każda encja to dokument ze wspólną kopertą. Ten sam kształt obowiązuje w IndexedDB, w API i w eksporcie.
2. **Jedno źródło schematu.** Schematy Zod w `src/domain`. Typy TypeScript są z nich wyprowadzane.
3. **Logi są źródłem prawdy.** Wartości pochodne (e1RM, VDOT, stagnacja, realizacja) nie są zapisywane.
4. **Usunięcie to znacznik.** Dokument dostaje `deleted: true` i jest fizycznie czyszczony po 90 dniach.
5. **Identyfikatory.** Dokumenty tworzone przez użytkownika: UUID v7. Dokumenty generowane przez silnik lub import: identyfikator deterministyczny, żeby dwa urządzenia wytworzyły ten sam dokument.
6. **Daty.** Dzień jako `YYYY-MM-DD` w strefie użytkownika; chwile jako milisekundy od epoki.
7. **Jednostki w danych:** kilogramy, metry, sekundy. Formatowanie (km, min/km) należy do interfejsu.

### Koperta dokumentu

```ts
type Doc<T> = {
  id: string
  type: DocType
  updatedAt: number        // ms; zegar urządzenia w chwili ostatniej zmiany
  deleted?: true
  schemaVersion: number    // wersja kształtu `data` dla danego typu
  data: T
}
```

## 2. Mapa encji

```mermaid
erDiagram
    PROFILE ||--o{ BLOCK : "ma"
    BLOCK }o--o{ WORKOUT_TEMPLATE : "szkielet tygodnia"
    BLOCK ||--o{ PLANNED_SESSION : "decyzje o sesjach"
    PLANNED_SESSION ||--o| WORKOUT_LOG : "wykonana jako"
    PLANNED_SESSION ||--o| RUN_LOG : "wykonana jako"
    EXTERNAL_ACTIVITY ||--o| RUN_LOG : "źródło"
    READINESS ||--o| WORKOUT_LOG : "poprzedza"
    READINESS ||--o| RUN_LOG : "poprzedza"
    PROPOSAL ||--o{ PLAN_CHANGE : "po akceptacji"
    BLOCK ||--o{ PLAN_OVERRIDE : "zmiany czasowe"
    EXERCISE_PREFS }o--|| EXERCISE : "dotyczy"
    WORKOUT_LOG }o--o{ EXERCISE : "używa"
    AI_INTERACTION ||--o| PROPOSAL : "tworzy"
```

| Typ dokumentu | Liczność | Identyfikator | Tworzy |
|---|---|---|---|
| `profile` | 1 | `profile` | użytkownik |
| `settings` | 1 | `settings` | użytkownik |
| `exercise` | własne ćwiczenia | UUID | użytkownik |
| `exercisePrefs` | 0–1 na ćwiczenie | `pref:<exerciseId>` | użytkownik |
| `workoutTemplate` | „Moje treningi”: 1 na sesję | UUID lub `tpl:<nazwa>` (import) | użytkownik / import |
| `block` | 1 aktywny + zakończone (od M2) | `block:<pierwszy dzień>` | silnik / propozycja |
| `plannedSession` | 0–1 na sesję tygodnia: tylko pominięte i przeniesione | `ps:<pierwszy dzień tygodnia>:<templateId>` | użytkownik |
| `planOverride` | zmiany na zakres dat | UUID | użytkownik / AI |
| `workoutLog` | 1 na trening siłowy | UUID | użytkownik |
| `runLog` | 1 na bieg | UUID lub `run:<provider>:<externalId>` | użytkownik / import |
| `externalActivity` | 1 na zaimportowaną aktywność | `ext:<provider>:<externalId>` | serwer / import pliku |
| `readiness` | 0–1 na sesję | UUID | użytkownik |
| `fitnessEvent` | wyniki testów i zawodów | UUID | użytkownik |
| `bodyMetric` | pomiary | `bm:<data>` | użytkownik |
| `pause` | pauzy planu | UUID | użytkownik |
| `proposal` | propozycje zmian | UUID | silnik / AI |
| `planChange` | dziennik zmian planu | UUID | każda zmiana |
| `aiInteraction` | rozmowy i podsumowania | UUID | klient po odpowiedzi AI |

## 3. Typy wspólne

```ts
type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7            // 1 = poniedziałek
type Day = string                                    // 'YYYY-MM-DD'

type MuscleGroup =
  | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps'
  | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'abs'

type SlotRole =
  | 'push_horizontal' | 'push_vertical' | 'pull_horizontal' | 'pull_vertical'
  | 'squat' | 'hinge' | 'single_leg'
  | 'iso_delts_side' | 'iso_delts_rear' | 'iso_biceps' | 'iso_triceps'
  | 'iso_quads' | 'iso_hamstrings' | 'iso_glutes' | 'iso_calves' | 'iso_abs' | 'iso_chest' | 'iso_back'

type Equipment = 'gym' | 'dumbbells' | 'pullup_bar'   // siłownia obejmuje wszystko; pozostałe opisują trening w domu

type BodyArea = 'shoulder' | 'elbow' | 'wrist' | 'low_back' | 'hip' | 'knee' | 'ankle'

type SessionFocus = 'upper' | 'lower' | 'full' | 'push' | 'pull' | 'legs'
type RunType = 'easy' | 'easy_strides' | 'long' | 'tempo' | 'intervals' | 'hills' | 'recovery' | 'test' | 'race'
type Level = 'beginner' | 'intermediate' | 'advanced'
type Source = 'engine' | 'user' | 'ai'
```

## 4. Dokumenty

### 4.1 Profil i ustawienia

Od M2 profil przechowuje odpowiedzi z wywiadu startowego: `strengthLevel`, `goal`, `priorityMuscles`, `equipment`, `maxSessionMin`, `runsPerWeek`. Poza stażem wszystkie są opcjonalne, bo użytkownik z własnymi treningami nie przechodzi wywiadu. Dni treningowe zapisuje blok. Pozostałe pola poniżej dochodzą z częścią biegową (M3).

```ts
type ProfileM2 = {
  strengthLevel: Level
  goal?: 'physique' | 'strength' | 'fitness'
  priorityMuscles: MuscleGroup[]         // maks. 3
  equipment?: Equipment[]                // 'gym' | 'dumbbells' | 'pullup_bar'; pusta lista = sama masa ciała
  maxSessionMin?: number
  runsPerWeek?: number
}
```

```ts
type Profile = {
  strengthLevel: Level
  runLevel: 'starter' | Level
  runSharePct: number                    // 0–100: priorytet biegania; siła = 100 − wartość
  priorityMuscles: MuscleGroup[]         // maks. 3
  availability: {
    days: Weekday[]
    strengthPerWeek: number              // 0–6
    runsPerWeek: number                  // 0–5
    maxSessionMin: number
    allowDoubles: boolean
    longRunDay?: Weekday
  }
  equipment: Equipment[]
  excludedExerciseIds: string[]
  painAreas: BodyArea[]
  runGoal: {
    kind: 'general' | '5k' | '10k' | 'half' | 'marathon'
    raceDate?: Day
    targetTimeSec?: number
    weeklyKmCap?: number
  }
  runBaseline: { weeklyKm: number; easyRun?: { distanceM: number; durationSec: number } }
  bodyWeightKg?: number
  hrMax?: number
  onboardedAt?: number
}

type Settings = {
  weekStart: Weekday                     // domyślnie 1
  theme: 'dark' | 'light' | 'system'
  increments: { barbell: number; dumbbell: number; machine: number; bodyweight: number }
  blockWorkWeeks: number                 // 3–6
  ai: { enabled: boolean }
}
```

### 4.2 Ćwiczenia

Ćwiczenia wbudowane są w kodzie (`src/catalog`) i mają stałe identyfikatory tekstowe (np. `bench_press_barbell`). Dokument `exercise` opisuje tylko ćwiczenia własne. Kształt jest wspólny.

```ts
type Tier = 'main' | 'supplementary' | 'accessory'      // główne / uzupełniające / dodatkowe

type Exercise = {
  name: string
  tier: Tier                             // domyślna rola w sesji; slot może ją nadpisać
  measure: 'reps' | 'time'
  load: 'external' | 'bodyweight' | 'assisted' | 'none'   // 'none': skoki, mobilność, guma
  unilateral: boolean                    // powtórzenia i czas zapisywane na stronę
  primary?: MuscleGroup                  // brak = nie liczy się do objętości (mobilność, plyometria)
  secondary: MuscleGroup[]
  // Pola potrzebne dopiero silnikowi (M2); w dzienniku opcjonalne:
  role?: SlotRole
  equipment?: Equipment[]
  stress?: BodyArea[]                    // obszary, które ćwiczenie obciąża
  fatigue?: 1 | 2 | 3                    // koszt zmęczenia ogólnego
  defaultRange?: [number, number]
  incrementKind?: 'barbell' | 'dumbbell' | 'machine' | 'bodyweight'
  hint?: string
}

type ExercisePrefs = {
  exerciseId: string
  increment?: number
  range?: [number, number]
  note?: string                          // np. ustawienie siedziska
}
```

### 4.3 Plan, blok, szkielet

```ts
/** „Moje treningi”: sesja do wyboru w trybie dziennika. Jeden dokument na sesję. */
type WorkoutTemplate = {
  name: string                           // 'Trening 1'
  order: number
  focus?: SessionFocus
  slots: Slot[]
  archived?: boolean                     // ukryty na listach; historia zachowuje jego nazwę
  source?: Source                        // 'engine' dla sesji ułożonej przez generator planu
}

/**
 * Blok prowadzony przez silnik (od M2). Aktywny blok znaczy, że programowanie
 * jest włączone; bez niego aplikacja działa jako dziennik.
 */
type Block = {
  index: number                          // 1, 2, 3…
  startDate: Day                         // pierwszy dzień tygodnia 1
  workWeeks: number                      // 3–6; po nich tydzień deloadu
  status: 'active' | 'done'
  sessions: { templateId: string; day: Weekday }[]   // szkielet tygodnia: „Moje treningi” i ich dni
  source: Source
}

type Slot = {
  id: string
  exerciseId: string
  role?: SlotRole
  tier?: Tier                            // nadpisanie roli ćwiczenia w tej sesji
  sets: number
  range: [number, number]                // równe wartości = stała liczba powtórzeń (lub sekund)
  rir?: number                           // docelowy RIR
  tempo?: string                         // np. '3010'; 'xxxx' = dynamicznie
  locked?: boolean                       // ćwiczenie przypięte: silnik i AI go nie zamieniają
  edited?: boolean                       // parametry zmienione ręcznie
}

```

Szkielet tygodnia to odwołania do dokumentów `workoutTemplate`, a nie ich kopia: trening edytowany w „Moich treningach” jest od razu treningiem z planu, a kolejny blok dziedziczy listę sesji. Osobnego dokumentu planu nie ma, bo plan jest jeden. Identyfikator bloku wynika z daty startu, żeby dwa urządzenia utworzyły ten sam dokument.

Część biegowa (od M3) rozszerzy blok o plan kilometrażu i sesje biegowe:

```ts
type BlockRunPlan = {
  week1Km: number
  growthPct: number                      // domyślnie 7
  capKm: number
  qualityRotation: RunType[]             // np. ['tempo','intervals','tempo','intervals']
}

type RunTemplate = {
  id: string
  runKind: 'easy' | 'easy_strides' | 'quality' | 'long'
  day?: Weekday
  dayPinned?: boolean
  fixed?: { distanceM?: number; durationSec?: number; runType?: RunType }   // nadpisanie ręczne
}
```

### 4.4 Tydzień i zaplanowane sesje

```ts
/**
 * Decyzja użytkownika o jednej sesji w jednym tygodniu. Dokument istnieje
 * tylko wtedy, gdy sesję pominięto albo przeniesiono na inny dzień.
 */
type PlannedSession = {
  weekStart: Day
  templateId: string
  status: 'planned' | 'skipped'
  date?: Day                             // przeniesiona na ten dzień (w tym samym tygodniu)
  skipReason?: string
}
```

Tydzień nie jest dokumentem. Z bloku wylicza się numer tygodnia (`1…workWeeks`, deload = `workWeeks + 1`) i daty sesji, a status sesji z logów: sesja jest **wykonana**, gdy istnieje zakończony `workoutLog` z jej `plannedSessionId` albo z tym samym `templateId` i datą w tym tygodniu; **w trakcie**, gdy taki wpis jest niezakończony; **pominięta**, gdy użytkownik ją pominął albo tydzień minął; w pozostałych przypadkach **zaplanowana**. Wpis po fakcie zmienia więc status bez żadnej dodatkowej operacji.

Recepta biegu (od M3):

```ts
type RunPrescription = {
  runType: RunType
  distanceM: number
  durationSec: number                    // szacunek
  targetRpe: number
  steps: RunStep[]
  reason: Reason
  edited?: boolean
}

type RunStep =
  | { kind: 'steady'; label: 'warmup' | 'main' | 'cooldown'; distanceM?: number; durationSec?: number; pace: PaceRange }
  | { kind: 'repeat'; times: number; work: { distanceM?: number; durationSec?: number; pace: PaceRange }; rest: { durationSec: number; mode: 'jog' | 'walk' | 'stand' } }

type PaceRange = { fastSecPerKm: number; slowSecPerKm: number; zone: 'Rec' | 'E' | 'M' | 'T' | 'I' | 'R' }
type Reason = { code: string; params: Record<string, number | string> }
```

### 4.5 Zmiany czasowe i pauzy

```ts
type PlanOverride = {
  from: Day
  to: Day
  ops: PlanOp[]                          // stosowane przy generowaniu tygodni z tego zakresu
  note: string
  source: Source
}

type Pause = { from: Day; to: Day; reason?: 'vacation' | 'illness' | 'other' }
```

### 4.6 Logi

```ts
type WorkoutLog = {
  plannedSessionId?: string
  templateId?: string                    // sesja z „Moich treningów” (tryb dziennika) lub szkieletu
  title: string                          // nazwa sesji w chwili wpisu, np. 'Trening 1'
  status: 'in_progress' | 'done'         // w trakcie wpisywania / zakończony; historia i raporty liczą tylko zakończone
  date: Day                              // dzień treningu; może być wcześniejszy niż dzień wpisu
  loggedAt: number                       // chwila utworzenia wpisu
  durationMin?: number                   // opcjonalnie; aplikacja nie mierzy czasu
  readinessId?: string
  context?: { label?: string; blockId?: string; weekIndex?: number; isDeload?: boolean; readinessScore?: 1 | 2 | 3 | 4 | 5 }
  exercises: LoggedExercise[]
  sessionRpe?: number
  note?: string
}

type LoggedExercise = {
  exerciseId: string
  slotId?: string
  tier?: Tier
  range?: [number, number]
  targetRir?: number
  rir?: number                           // zapas podany raz dla ćwiczenia (zwykle ostatnia seria)
  tempo?: string
  prescription?: {                       // migawka recepty z chwili otwarcia sesji
    weightKg?: number
    reps: number[]
    baseWeightKg?: number                // przed modyfikacją samopoczucia
    reason: Reason
  }
  sets: LoggedSet[]
  note?: string
}

type LoggedSet = {
  kind: 'work' | 'warmup' | 'drop'
  weightKg?: number                      // brak = bez obciążenia lub niezapisany; dla masy ciała: ciężar dodatkowy
  reps?: number                          // dla ćwiczeń jednostronnych: na stronę
  durationSec?: number                   // ćwiczenia na czas
  rir?: number                           // opcjonalnie dla pojedynczej serii; nadpisuje wartość ćwiczenia
  done: boolean
}

type RunLog = {
  plannedSessionId?: string
  date: Day
  startedAt?: number
  sport: 'run' | 'bike' | 'other'        // rower i inne liczą się do czasu, nie do kilometrażu biegowego
  runType?: RunType
  planned?: string                       // opis zadanej jednostki, tekstem
  distanceM?: number
  movingSec?: number
  elapsedSec?: number
  avgHr?: number
  maxHr?: number
  elevationM?: number
  laps?: { distanceM: number; durationSec: number; avgHr?: number }[]
  rpe?: number
  completion?: 'as_planned' | 'shortened' | 'aborted'
  note?: string
  source: 'manual' | 'garmin' | 'file'
  url?: string                           // odnośnik do aktywności, np. w Garmin Connect
  externalActivityId?: string
}

type ExternalActivity = {
  provider: 'garmin' | 'file'
  externalId: string
  sport: string
  startedAt: number
  distanceM: number
  movingSec: number
  elapsedSec?: number
  avgHr?: number
  maxHr?: number
  elevationM?: number
  laps?: { distanceM: number; durationSec: number; avgHr?: number }[]
  status: 'new' | 'linked' | 'ignored'
  importedAt: number
}

type Readiness = {
  date: Day
  at: number
  score: 1 | 2 | 3 | 4 | 5
  flags: { poorSleep?: true; sorenessLegs?: true; sorenessUpper?: true; illness?: true; stress?: true; pain?: BodyArea[] }
  plannedSessionId?: string
  applied: 'modified' | 'ignored' | 'moved' | 'none'
}

type FitnessEvent = { date: Day; kind: 'race' | 'test' | 'manual'; distanceM?: number; durationSec?: number; vdot: number }
type BodyMetric  = { date: Day; weightKg: number }
```

### 4.7 Propozycje, zmiany, AI

```ts
type Proposal = {
  createdAt: number
  source: 'engine' | 'ai'
  kind: 'next_block' | 'weekly_tweak' | 'coach' | 'early_deload'
  status: 'pending' | 'accepted' | 'partly_accepted' | 'rejected' | 'expired'
  summary: string
  items: {
    id: string
    op: PlanOp
    reason: string
    validation: { ok: boolean; issue?: string }
    accepted?: boolean
  }[]
  aiInteractionId?: string
}

type PlanChange = {
  at: number
  source: Source
  ops: PlanOp[]
  inverse: PlanOp[]                      // do cofnięcia zmiany
  proposalId?: string
}

type AiInteraction = {
  at: number
  kind: 'block_proposal' | 'weekly_review' | 'coach'
  userText?: string
  reply: string
  model: string
  usage: { inputTokens: number; outputTokens: number; costUsd: number }
  proposalId?: string
  weekStart?: Day
}
```

## 5. Operacje na planie

Każda zmiana struktury planu (ręczna, z silnika, z AI) jest wyrażona tym samym słownikiem operacji. Dzięki temu jeden walidator, jeden mechanizm cofania i jeden ekran propozycji obsługują wszystkie źródła.

```ts
type PlanOp =
  | { op: 'slot.swap';      sessionId: string; slotId: string; exerciseId: string }
  | { op: 'slot.add';       sessionId: string; slot: Omit<Slot, 'id'>; position?: number }
  | { op: 'slot.remove';    sessionId: string; slotId: string }
  | { op: 'slot.update';    sessionId: string; slotId: string; patch: Partial<Pick<Slot, 'sets' | 'range' | 'rir' | 'locked'>> }
  | { op: 'slot.move';      sessionId: string; slotId: string; position: number }
  | { op: 'session.add';    template: SessionTemplate }
  | { op: 'session.remove'; sessionId: string }
  | { op: 'session.update'; sessionId: string; patch: { name?: string; day?: Weekday; dayPinned?: boolean; runKind?: RunTemplate['runKind']; fixed?: RunTemplate['fixed'] } }
  | { op: 'block.update';   patch: { workWeeks?: number; runPlan?: Partial<Block['runPlan']> } }
  | { op: 'block.deloadNow' }
  | { op: 'plan.pause';     from: Day; to: Day }
  | { op: 'profile.update'; patch: Partial<Profile> }
  | { op: 'exercise.exclude'; exerciseId: string }
```

Zasięg operacji:

| Zasięg | Gdzie trafia zmiana |
|---|---|
| Na stałe | `block.skeleton` bieżącego bloku (i kolejne bloki dziedziczą) |
| Na zakres dat | dokument `planOverride`; stosowany przy generowaniu tygodni z zakresu |
| Tylko ta sesja | migawka w `plannedSession` |

Zastosowanie operacji tworzy wpis `planChange` z operacjami odwrotnymi.

## 6. Synchronizacja

### 6.1 Protokół

Jedno żądanie robi wysyłkę i pobranie.

```
POST /api/sync
→ { cursor: number, changes: Doc[] }
← { cursor: number, changes: Doc[], more: boolean }
```

Serwer:

1. Dla każdego dokumentu z `changes`: zapisuje go, jeśli nie istnieje albo `updatedAt` jest nowszy lub równy zapisanemu. Zapis dostaje kolejny numer `rev` z globalnego licznika. Starsza wersja jest ignorowana.
2. Zwraca dokumenty z `rev` większym od przysłanego `cursor`, z pominięciem tych, które właśnie przyjął od tego klienta. Najwyżej 500 na odpowiedź; `more` sygnalizuje kolejną stronę.
3. `updatedAt` z przyszłości (ponad 5 minut względem zegara serwera) jest przycinany do czasu serwera.

Klient:

1. Wysyła dokumenty oznaczone jako zmienione (paczki po 200).
2. Po odpowiedzi zdejmuje oznaczenie z wysłanych, o ile nie zmieniły się w międzyczasie.
3. Każdy odebrany dokument zapisuje lokalnie, jeśli jest nowszy od lokalnego. Jeśli lokalny jest nowszy i oznaczony jako zmieniony, zostaje lokalny (pójdzie w kolejnej wysyłce).
4. Zapisuje nowy `cursor`.

### 6.2 Własności

- **Idempotentność.** Powtórzenie żądania nie zmienia wyniku.
- **Zbieżność.** Po synchronizacji obu urządzeń każde ma te same wersje dokumentów.
- **Konflikt** dotyczy jednego dokumentu; wygrywa późniejszy `updatedAt`. Granulacja dokumentów (jeden trening, jedna zaplanowana sesja, jeden blok) sprawia, że równoczesna edycja tego samego dokumentu jest mało prawdopodobna.
- **Dokumenty z serwera.** Zaimportowane aktywności (`externalActivity`) tworzy serwer; trafiają na urządzenia zwykłym pobraniem. Dopasowanie do planu i utworzenie `runLog` wykonuje klient, z deterministycznym identyfikatorem.

### 6.3 Wyzwalanie

Start aplikacji · powrót na pierwszy plan · odzyskanie sieci · 5 sekund po ostatniej zmianie · zakończenie sesji · ręcznie z Profilu. Nieudana próba jest ponawiana z rosnącym odstępem (do 5 minut).

## 7. Magazyn lokalny (IndexedDB)

Jedna tabela na typ dokumentu; dokument przechowywany w całości. Indeksy tylko tam, gdzie są zapytania.

| Tabela | Indeksy |
|---|---|
| `singletons` (`profile`, `settings`) | `id` |
| `exercises`, `exercisePrefs` | `id` |
| `workoutTemplates` | `id` |
| `blocks` | `id` (bloków jest kilka; aktywny wybierany w pamięci) |
| `plannedSessions` | `id` |
| `workoutLogs` | `id`, `date` (historia ćwiczenia jest filtrowana w pamięci; przy setkach treningów to wystarcza) |
| `runLogs` | `id`, `date` |
| `externalActivities` | `id`, `status`, `startedAt` |
| `readiness`, `fitnessEvents`, `bodyMetrics`, `pauses`, `planOverrides` | `id`, `date` lub `from` |
| `proposals` | `id`, `status` |
| `planChanges`, `aiInteractions` | `id`, `at` |
| `syncState` | `cursor`, `lastSyncAt`, `deviceId` |
| `localState` | `key`; wartości tylko dla tego urządzenia (np. czas ostatniego eksportu), poza synchronizacją i kopią |

Każda tabela dokumentów ma dodatkowo indeks `dirty` (dokumenty do wysłania).

## 8. Baza w chmurze (D1)

```sql
CREATE TABLE docs (
  owner          TEXT    NOT NULL DEFAULT 'owner',
  id             TEXT    NOT NULL,
  type           TEXT    NOT NULL,
  updated_at     INTEGER NOT NULL,
  rev            INTEGER NOT NULL,
  deleted        INTEGER NOT NULL DEFAULT 0,
  schema_version INTEGER NOT NULL,
  data           TEXT    NOT NULL,           -- JSON
  PRIMARY KEY (owner, id)
);
CREATE INDEX docs_rev ON docs (owner, rev);

CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);        -- licznik rev, wersja

CREATE TABLE integrations (
  owner        TEXT NOT NULL DEFAULT 'owner',
  provider     TEXT NOT NULL,
  secret_enc   TEXT NOT NULL,                -- klucz zaszyfrowany AES-GCM
  expires_at   INTEGER,
  status       TEXT NOT NULL,                -- active | expired | error
  last_sync_at INTEGER,
  sync_cursor  TEXT,
  PRIMARY KEY (owner, provider)
);

CREATE TABLE ai_usage (
  month         TEXT PRIMARY KEY,            -- 'YYYY-MM'
  input_tokens  INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cost_usd      REAL    NOT NULL DEFAULT 0,
  calls         INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE login_attempts (ip_hash TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX login_attempts_at ON login_attempts (ip_hash, at);
```

Serwer nie interpretuje pola `data`. Wyjątek: tworzy dokumenty `externalActivity` z importu.

## 9. Biblioteka wbudowana

Dane w kodzie, wersjonowane razem z aplikacją:

| Zasób | Zawartość | Rozmiar docelowy |
|---|---|---|
| Ćwiczenia | Kształt `Exercise`; polskie nazwy; stałe identyfikatory | około 120 |
| Szablony sesji | Podziały z [03 §4.1](03-silnik-treningowy.md#41-podzia%C5%82-tygodnia) jako listy ról z domyślnymi seriami i zakresami | 6 podziałów |
| Przepisy biegów | Parametryzowane struktury akcentów z [03 §6.4](03-silnik-treningowy.md#64-akcenty) | około 10 |
| Teksty powodów | Kod → szablon zdania | według [03 §12](03-silnik-treningowy.md#12-wyja%C5%9Bnienia) |

Identyfikatory ćwiczeń wbudowanych nigdy się nie zmieniają. Usunięcie ćwiczenia z biblioteki oznacza oznaczenie go jako wycofanego, bez kasowania, żeby historia pozostała czytelna.

## 10. Eksport i import

Eksport to jeden plik JSON:

```json
{ "app": "wrkout", "exportedAt": 1795000000000, "formatVersion": 1, "docs": [ /* wszystkie dokumenty w kopercie */ ] }
```

Import scala dokumenty tą samą regułą co synchronizacja (wygrywa nowszy `updatedAt`). Import do pustej aplikacji odtwarza pełny stan.

## 11. Migracje

- **Kształt dokumentu:** pole `schemaVersion` per typ. Przy odczycie starszej wersji warstwa danych podnosi dokument do bieżącego kształtu funkcją migrującą i zapisuje go z powrotem.
- **IndexedDB:** zmiany tabel i indeksów przez wersje Dexie.
- **D1:** pliki SQL w `migrations/`; zmiany kształtu dokumentów ich nie wymagają.
- **Zgodność wstecz:** aplikacja odrzuca dokumenty z `schemaVersion` wyższą niż zna i prosi o aktualizację, zamiast je nadpisywać.
