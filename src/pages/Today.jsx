import { savePlace, takeStart } from '../lib/place'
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
import FoodGrid from '../components/today/FoodGrid'
import MealPlanCard from '../components/today/MealPlanCard'
import mpStyles from '../components/today/MealPlan.module.css'
import { normalizeMealPlan, isPlanDay, capFor, proteinFor } from '../lib/mealPlan'
import WeightCard from '../components/today/WeightCard'
import TagsCard from '../components/today/TagsCard'
import StrugglingSheet from '../components/today/StrugglingSheet'
import { RoughBanner } from '../components/today/RoughDay'
import RecapBanner from '../components/recap/RecapBanner'
import { ThisWeekLine, PatternCard, CheckinNudge } from '../components/today/Insights'
import CheckinsCard from '../components/today/CheckinsCard'
import { burnForDay } from '../lib/burn'
import { getDrinks } from '../lib/drinks'
import { Flame, ChevronLeft, ChevronRight, CloudRain, HeartHand, ArrowUpRight } from '../components/Icons'
import WeightDetail from '../components/weight/WeightDetail'
import { MonthRecapBanner } from '../components/recap/MonthRecap'
import styles from '../components/today/Today.module.css'

export default function Today({ data, onOpenRecap, onOpenMonth, onGoSettings }) {
  const { settings, foodLogs, weights, steps, alcohol, gym, dayMeta } = data

  // null = "follow the real today" (so the app rolls over at midnight by itself)
  const [picked, setPicked] = useState(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [weightOpen, setWeightOpenState] = useState(() => takeStart('weight') === 'today')
  const setWeightOpen = (open) => {
    setWeightOpenState(open)
    savePlace({ weight: open ? 'today' : null, weightScroll: 0 })
  } // Deeper look, opened from the plan check-in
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

  // ---- Meal plan mode
  const [extraOpen, setExtraOpen] = useState(false)
  const mp = normalizeMealPlan(settings.meal_plan)
  const planDay = mp.on && isPlanDay(date, settings, foodLogs)
  const skippedToday = mp.on && mp.skip.includes(date)
  const dayCap = capFor(date, settings, foodLogs)
  const protein = proteinFor(date, foodLogs)
  const updateMealPlan = (patch) => data.updateSettings({ meal_plan: { ...mp, ...patch } })
  const today = todayKey()
  const toggleDone = (field, prevField) =>
    mp[field] === today
      ? updateMealPlan({ [field]: mp[prevField], [prevField]: null }) // tapped by mistake: undo
      : updateMealPlan({ [field]: today, [prevField]: mp[field] })
  const toggleBought = (key) =>
    mp.bought[key] === today
      ? updateMealPlan({ bought: { ...mp.bought, [key]: mp.bought_prev[key] ?? null } })
      : updateMealPlan({
          bought: { ...mp.bought, [key]: today },
          bought_prev: { ...mp.bought_prev, [key]: mp.bought[key] ?? null }
        })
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
  // Week budget: 1,300 on plan days, your normal cap on the others
  const weekBudget = useMemo(
    () => Array.from({ length: 7 }, (_, i) => capFor(addDays(week.start, i), settings, foodLogs)).reduce((a, b) => a + b, 0),
    [week.start, settings, foodLogs]
  )

  const meta = metaMap[date]
  const rough = meta?.rough ?? false
  const setDay = (patch) => data.updateDay(date, patch)
  const plans = Array.isArray(settings.if_then) ? settings.if_then : []

  const dayWeights = weights
    .filter((w) => w.log_date === date)
    .sort((a, b) => a.logged_at.localeCompare(b.logged_at))

  return (
    <div className={styles.page}>
      {/* ---------- Header: title + streak, then the date with small arrows ---------- */}
      <header className={styles.head}>
        <div className={styles.headTop}>
          <h1 className={styles.title}>{dayTitle(date)}</h1>
          {isToday ? (
            <span className={styles.streakChip}>
              <Flame size={15} /> {streak}-day streak
            </span>
          ) : (
            <button className={styles.streakChip} onClick={() => setPicked(null)}>
              Back to today <ChevronRight size={14} />
            </button>
          )}
        </div>
        <div className={styles.dateRow}>
          <button className={styles.dateArrow} onClick={() => go(-1)} aria-label="Previous day">
            <ChevronLeft size={16} />
          </button>
          <span className={styles.dateText}>{formatHeaderDate(date)}</span>
          <button className={styles.dateArrow} onClick={() => go(1)} disabled={isToday} aria-label="Next day">
            <ChevronRight size={16} />
          </button>
        </div>
        {isToday && <ThisWeekLine data={data} />}
      </header>

      {/* ---------- Gentle chips: rough day, struggling, Lumi & Mimi ---------- */}
      <div className={styles.chips}>
        <button
          className={`${styles.chip} ${rough ? styles.chipOn : ''}`}
          onClick={() => setDay({ rough: !rough })}
          aria-pressed={rough}
        >
          <CloudRain size={16} className={styles.chipLead} /> Rough day
        </button>
        <button className={styles.chip} onClick={() => setHelpOpen(true)}>
          <HeartHand size={16} className={styles.chipLead} /> I'm struggling
        </button>
        <a
          className={styles.chip}
          href="https://lumi-mimi.vercel.app/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open Lumi and Mimi, my self-care app"
        >
          Lumi &amp; Mimi <ArrowUpRight size={15} />
        </a>
      </div>

      {rough && <RoughBanner onOff={() => setDay({ rough: false })} />}
      {!isToday && <p className={styles.pastNote}>Filling in a past day: everything you log goes to {formatHeaderDate(date)}.</p>}

      <div className={styles.cols}>
        {/* Left (or first on a phone): what you open the app for */}
        <div className={styles.col}>
          <RingHero
            kcal={kcal}
            cap={dayCap}
            weekBudget={weekBudget}
            steps={daySteps}
            stepGoal={settings.step_goal}
            gentle={rough}
            week={week}
            onSaveSteps={(v) => data.setStepsFor(date, v)}
            burn={burnForDay(data.gym, data.steps, date)}
          />

          {planDay && (
            <MealPlanCard
              dayFood={dayFood}
              kcal={kcal}
              protein={protein}
              isToday={isToday}
              mp={mp}
              onTick={(m) => data.addFood({ key: m.key, name: m.name, kcal: m.kcal, protein: m.protein }, date)}
              onUntick={data.removeFood}
              onSkip={() => updateMealPlan({ skip: [...mp.skip.filter((d) => d >= addDays(today, -60)), date] })}
              onEggs={() => toggleDone('eggs_at', 'eggs_prev')}
              onBought={toggleBought}
              extraOpen={extraOpen}
              onToggleExtra={() => setExtraOpen((v) => !v)}
            />
          )}
          {skippedToday && (
            <button
              className={mpStyles.backLink}
              onClick={() => updateMealPlan({ skip: mp.skip.filter((d) => d !== date) })}
            >
              Follow my meal plan today
            </button>
          )}

          {(!planDay || extraOpen) && (
            <FoodGrid
              foods={foods}
              todayLogs={dayFood}
              onAdd={(food) => data.addFood(food, date)}
              onUndo={(key) => data.removeLatestFood(key, date)}
              onRemove={data.removeFood}
            />
          )}
        </div>

        {/* Right (or below): notes, check-ins, weight, tags */}
        <div className={styles.col}>
          {isToday && <RecapBanner data={data} onOpen={onOpenRecap} />}
          {isToday && onOpenMonth && <MonthRecapBanner onOpen={onOpenMonth} />}
          {isToday && <PatternCard data={data} />}
          {isToday && <CheckinNudge data={data} onOpen={() => setWeightOpen(true)} />}

          <CheckinsCard
            date={date}
            meta={meta}
            waterGoal={settings.water_goal ?? 3000}
            onDay={setDay}
            alcMap={alcMap}
            alcStreak={alcoholStreak(alcMap)}
            alcBest={bestAlcoholStreak(alcMap)}
            onAlcohol={data.setAlcoholFor}
            gymMap={gymMap}
            gymSessions={gym.filter((g) => g.log_date === date)}
            gymWeekCount={gymDaysInWeek(gymMap, date)}
            gymGoal={settings.gym_goal ?? 4}
            restDays={settings.gym_rest_days ?? [0]}
            onGymAdd={(kcalBurned) => data.addGym(kcalBurned, date)}
            onGymRemove={data.removeGym}
            drinks={{
              list: getDrinks(settings.food_overrides),
              dayLogs: dayFood,
              add: (d) => data.addFood(d, date),
              removeOne: (key) => data.removeLatestFood(key, date),
              setKcal: (key, kcal) =>
                data.updateSettings({ food_overrides: { ...(settings.food_overrides ?? {}), [key]: { kcal } } })
            }}
          />

          <WeightCard
            isToday={isToday}
            todayLowest={weightMap[date] ?? null}
            todayEntries={dayWeights}
            last7={lastNDays(7, date).map((k) => weightMap[k] ?? null)}
            onAdd={(kg) => data.addWeight(kg, date)}
            onRemove={data.removeWeight}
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

    </div>
  )
}
