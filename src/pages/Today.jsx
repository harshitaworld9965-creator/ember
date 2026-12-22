import { useMemo, useState } from 'react'
import { todayKey, formatHeaderDate, lastNDays, addDays, dayTitle } from '../lib/dates'
import {
  lowestWeightByDay,
  alcoholByDay,
  loggingStreak,
  alcoholStreak,
  bestAlcoholStreak,
  gymByDay,
  gymDaysInWeek,
  dayMetaByDay,
  weekCalories
} from '../lib/stats'
import { getFoods } from '../lib/foods'
import RingHero from '../components/today/RingHero'
import WeekBudget from '../components/today/WeekBudget'
import FoodGrid from '../components/today/FoodGrid'
import StepsRow from '../components/today/StepsRow'
import WaterMedsCard from '../components/today/WaterMedsCard'
import WeightCard from '../components/today/WeightCard'
import AlcoholCard from '../components/today/AlcoholCard'
import GymCard from '../components/today/GymCard'
import TagsCard from '../components/today/TagsCard'
import StrugglingSheet from '../components/today/StrugglingSheet'
import { RoughBanner } from '../components/today/RoughDay'
import RecapBanner from '../components/recap/RecapBanner'
import ProudRoughCard from '../components/proud/ProudRoughCard'
import ProudMomentSheet from '../components/proud/ProudMomentSheet'
import { ThisWeekLine, PatternCard, CheckinNudge } from '../components/today/Insights'
import WeightDetail from '../components/weight/WeightDetail'
import { MonthRecapBanner } from '../components/recap/MonthRecap'
import styles from '../components/today/Today.module.css'

export default function Today({ data, onOpenRecap, onOpenMonth, onGoSettings }) {
  const { settings, foodLogs, weights, steps, alcohol, gym, dayMeta } = data

  // null = "follow the real today" (so the app rolls over at midnight by itself)
  const [picked, setPicked] = useState(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [proudOpen, setProudOpen] = useState(null) // null | { first: entry or null }
  const [weightOpen, setWeightOpen] = useState(false) // Deeper look, opened from the plan check-in
  const realToday = todayKey()
  const date = picked ?? realToday
  const isToday = date === realToday
  const go = (n) => {
    const next = addDays(date, n)
    setPicked(next >= realToday ? null : next) // never go into the future
  }

  const foods = useMemo(() => getFoods(settings.food_overrides), [settings.food_overrides])
  const dayFood = foodLogs.filter((f) => f.log_date === date)
  const kcal = dayFood.reduce((sum, f) => sum + f.kcal, 0)
  const daySteps = steps.find((s) => s.log_date === date)?.steps ?? 0

  const weightMap = useMemo(() => lowestWeightByDay(weights), [weights])
  const alcMap = useMemo(() => alcoholByDay(alcohol), [alcohol])
  const metaMap = useMemo(() => dayMetaByDay(dayMeta), [dayMeta])
  const streak = useMemo(
    () => loggingStreak({ foodLogs, weights, steps, alcohol, gym, dayMeta }),
    [foodLogs, weights, steps, alcohol, gym, dayMeta]
  )
  const gymMap = useMemo(() => gymByDay(gym), [gym])
  const week = useMemo(() => weekCalories(foodLogs, date), [foodLogs, date])

  const meta = metaMap[date]
  const rough = meta?.rough ?? false
  const setDay = (patch) => data.updateDay(date, patch)
  const plans = Array.isArray(settings.if_then) ? settings.if_then : []

  const dayWeights = weights
    .filter((w) => w.log_date === date)
    .sort((a, b) => a.logged_at.localeCompare(b.logged_at))

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.dateNav}>
          <button className={styles.navBtn} onClick={() => go(-1)} aria-label="Previous day">
            ‹
          </button>
          <div>
            <h1 className={styles.title}>{dayTitle(date)}</h1>
            <p className={styles.date}>{formatHeaderDate(date)}</p>
            {isToday && <ThisWeekLine data={data} />}
          </div>
          <button className={styles.navBtn} onClick={() => go(1)} disabled={isToday} aria-label="Next day">
            ›
          </button>
        </div>
        {isToday ? (
          <div className={styles.streak}>
            <span>🔥</span> {streak}-day streak
          </div>
        ) : (
          <button className={styles.backToday} onClick={() => setPicked(null)}>
            Today ›
          </button>
        )}
      </header>

      {/* Gentle buttons for hard days + a shortcut to the Lumi & Mimi self-care app */}
      <div className={styles.helpRow}>
        <button
          className={`${styles.helpBtn} ${rough ? styles.helpOn : ''}`}
          onClick={() => setDay({ rough: !rough })}
          aria-pressed={rough}
        >
          🌧 {rough ? 'Rough day: on' : 'Rough day'}
        </button>
        <button className={styles.helpBtn} onClick={() => setHelpOpen(true)}>
          🫶 I'm struggling
        </button>
        <a
          className={`${styles.helpBtn} ${styles.helpLink}`}
          href="https://lumi-mimi.vercel.app/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open Lumi and Mimi, my self-care app"
        >
          🐻 Lumi &amp; Mimi ↗
        </a>
      </div>

      {isToday && <PatternCard data={data} />}
      {isToday && <CheckinNudge data={data} onOpen={() => setWeightOpen(true)} />}

      {rough && <RoughBanner onOff={() => setDay({ rough: false })} />}
      {rough && isToday && data.proud.length > 0 && (
        <ProudRoughCard entries={data.proud} onOpen={(entry) => setProudOpen({ first: entry })} />
      )}

      {!isToday && <p className={styles.pastNote}>Filling in a past day: everything you log goes to {formatHeaderDate(date)}.</p>}

      {isToday && <RecapBanner data={data} onOpen={onOpenRecap} />}
      {isToday && onOpenMonth && <MonthRecapBanner onOpen={onOpenMonth} />}

      <div className={styles.cols}>
        <div className={styles.col}>
          <RingHero
            kcal={kcal}
            cap={settings.calorie_cap}
            steps={daySteps}
            stepGoal={settings.step_goal}
            gentle={rough}
          />

          <WeekBudget week={week} cap={settings.calorie_cap} />

          <FoodGrid
            foods={foods}
            todayLogs={dayFood}
            onAdd={(food) => data.addFood(food, date)}
            onUndo={(key) => data.removeLatestFood(key, date)}
            onRemove={data.removeFood}
          />
        </div>

        <div className={styles.col}>
          <StepsRow steps={daySteps} goal={settings.step_goal} onSave={(v) => data.setStepsFor(date, v)} />

          <WaterMedsCard meta={meta} goal={settings.water_goal ?? 3000} onChange={setDay} />

          <GymCard
            date={date}
            gymMap={gymMap}
            todaySessions={gym.filter((g) => g.log_date === date)}
            weekCount={gymDaysInWeek(gymMap, date)}
            goal={settings.gym_goal ?? 4}
            restDays={settings.gym_rest_days ?? [0]}
            onAdd={(kcalBurned) => data.addGym(kcalBurned, date)}
            onRemove={data.removeGym}
          />

          <WeightCard
            isToday={isToday}
            todayLowest={weightMap[date] ?? null}
            todayEntries={dayWeights}
            last7={lastNDays(7, date).map((k) => weightMap[k] ?? null)}
            onAdd={(kg) => data.addWeight(kg, date)}
            onRemove={data.removeWeight}
          />

          <AlcoholCard
            date={date}
            map={alcMap}
            streak={alcoholStreak(alcMap)}
            best={bestAlcoholStreak(alcMap)}
            onSet={data.setAlcoholFor}
          />

          <TagsCard meta={meta} onChange={setDay} />
        </div>
      </div>

      {helpOpen && (
        <StrugglingSheet
          plans={plans}
          rough={rough}
          onRough={() => {
            setDay({ rough: true })
            setHelpOpen(false)
          }}
          onClose={() => setHelpOpen(false)}
          onEdit={() => {
            setHelpOpen(false)
            onGoSettings?.()
          }}
          hasProud={data.proud.length > 0}
          onProud={() => {
            setHelpOpen(false)
            setProudOpen({ first: null })
          }}
        />
      )}

      {weightOpen && (
        <WeightDetail
          wMap={weightMap}
          aMap={alcMap}
          metaMap={metaMap}
          gMap={gymMap}
          planSpec={settings.plan}
          burnData={data}
          onRedraw={(plan) => data.updateSettings({ plan })}
          onClose={() => setWeightOpen(false)}
        />
      )}

      {proudOpen && (
        <ProudMomentSheet entries={data.proud} first={proudOpen.first} onClose={() => setProudOpen(null)} />
      )}
    </div>
  )
}
