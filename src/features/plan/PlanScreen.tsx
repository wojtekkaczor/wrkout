import { useState } from 'react'
import { Link } from 'react-router'
import { STARTER_SETS } from '@/catalog'
import { addStarterSet, useWorkoutTemplates } from '@/data'
import {
  Card,
  EXERCISES_FORMS,
  List,
  Row,
  SETS_FORMS,
  Screen,
  Sheet,
  buttonClass,
  formatDay,
  plural,
} from '@/ui'
import { blockWeekLabel } from './labels'
import { usePlan } from './usePlan'
import { WeekCard } from './WeekCard'

const SESSIONS_FORMS = ['trening', 'treningi', 'treningów'] as const

/**
 * In journal mode: "Moje treningi", the sessions the user picks from when
 * logging (FR-PLAN-10). With programming on: the week of the plan first, and
 * the same list below it as the skeleton to edit.
 */
export function PlanScreen() {
  const templates = useWorkoutTemplates()
  const plan = usePlan()
  const block = plan?.block?.data
  const [choosing, setChoosing] = useState(false)
  const [adding, setAdding] = useState(false)
  const sorted = [...(templates ?? [])]
    .filter((template) => !template.data.archived)
    .sort(
    (a, b) => a.data.order - b.data.order || a.data.name.localeCompare(b.data.name, 'pl'),
  )

  const add = async (setId: string) => {
    setAdding(true)
    try {
      await addStarterSet(setId)
      setChoosing(false)
    } finally {
      setAdding(false)
    }
  }

  const starterSheet = choosing ? (
        <Sheet title="Gotowe zestawy treningów" onClose={() => setChoosing(false)}>
          <p className="text-caption text-muted">
            Zestaw dodaje treningi do listy. Każdy możesz potem zmienić albo usunąć.
          </p>
          <ul className="flex flex-col gap-2">
            {STARTER_SETS.map((set) => {
              const exercises = set.sessions.reduce((total, session) => total + session.slots.length, 0)
              return (
                <li key={set.id}>
                  <button
                    type="button"
                    disabled={adding}
                    onClick={() => void add(set.id)}
                    className="block min-h-14 w-full rounded-xl bg-surface-2 px-4 py-2 text-left disabled:opacity-50"
                  >
                    <span className="block text-body font-semibold">{set.name}</span>
                    <span className="block text-caption text-muted">
                      {set.description} · {plural(set.sessions.length, SESSIONS_FORMS)} ·{' '}
                      {plural(exercises, EXERCISES_FORMS)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Sheet>
      ) : null

  // Until there is anything to train from, the screen leads to building a plan.
  if (templates && plan && sorted.length === 0 && !block) {
    return (
      <Screen title="Treningi" subtitle="Tu będzie Twój plan i treningi, z których go układasz">
        <section aria-label="Zbudujmy Twój plan" className="rounded-3xl bg-accent-soft p-5">
          <h2 className="text-title-sm">Zbudujmy Twój plan</h2>
          <p className="mt-2 text-body text-muted">
            Kilka pytań i aplikacja ułoży tydzień treningów dopasowany do Twojego celu, czasu i
            sprzętu.
          </p>
          <Link to="/start" className={buttonClass('primary', 'mt-5 w-full')}>
            Zaczynamy
          </Link>
        </section>
        <Card title="Albo ułóż treningi sam" plain>
          <List>
            <Row title="Nowy trening" detail="Wybierz ćwiczenia, serie i zakresy" to="/plan/trening/nowy" />
            <Row
              title="Dodaj gotowy zestaw"
              detail="2, 3 albo 4 treningi w tygodniu"
              onClick={() => setChoosing(true)}
            />
          </List>
        </Card>
        {starterSheet}
      </Screen>
    )
  }

  return (
    <Screen
      title={block ? 'Plan' : 'Moje treningi'}
      subtitle={
        block
          ? plan.week
            ? blockWeekLabel(block, plan.week)
            : `Blok ${block.index} · start ${formatDay(block.startDate)}`
          : 'Sesje, z których wybierasz trening do wpisania'
      }
    >
      {plan && block ? <WeekCard plan={plan} /> : null}

      <Card title={block ? 'Moje treningi' : undefined} prominent plain>
        <List>
          {sorted.map((template) => {
            const sets = template.data.slots.reduce((total, slot) => total + slot.sets, 0)
            return (
              <Row
                key={template.id}
                title={<span className="font-semibold">{template.data.name}</span>}
                value={`${plural(template.data.slots.length, EXERCISES_FORMS)} · ${plural(sets, SETS_FORMS)}`}
                to={`/plan/trening/${encodeURIComponent(template.id)}`}
              />
            )
          })}
          <Row title="Nowy trening" to="/plan/trening/nowy" />
          <Row title="Dodaj gotowy zestaw" onClick={() => setChoosing(true)} />
        </List>
      </Card>

      {plan && block ? (
        <Card title="Plan" plain>
          <List>
            <Row
              title="Ustawienia planu"
              detail="Dni treningów, długość bloku, wyłączenie programowania"
              to="/plan/programowanie"
            />
            <Row
              title="Ułóż plan od nowa"
              detail="Wywiad i nowy tydzień treningów"
              to="/start"
            />
          </List>
        </Card>
      ) : null}
      {plan && !block ? (
        <section className="rounded-3xl bg-accent-soft p-5">
          <h2 className="text-headline">Programowanie</h2>
          <p className="mt-1 text-sub text-muted">
            Aplikacja może sama rozpisywać ciężary i powtórzenia na kolejne treningi, na podstawie
            Twoich wyników. Wpisywanie zostaje takie samo.
          </p>
          <Link to="/plan/programowanie" className={buttonClass('primary', 'mt-4 w-full')}>
            Włącz programowanie
          </Link>
          <Link to="/start" className={buttonClass('plain', 'mt-1 w-full')}>
            Ułóż mi nowy plan
          </Link>
        </section>
      ) : null}

      {starterSheet}
    </Screen>
  )
}
