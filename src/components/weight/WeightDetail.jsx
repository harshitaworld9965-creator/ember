import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  todayKey,
  addDays,
  lastNDays,
  parseKey,
  shortLabel,
} from "../../lib/dates";
import { rollingWeight } from "../../lib/stats";
import { makePlan, redrawPlan, nextCheckin, customPlan, ON_TRACK_KG } from "../../lib/plan";
import { whatIf, dayMaps, realBurn, periodAllowance, planGapLabel, paceSincePlan, PACE_MIN_DAYS } from "../../lib/insights";
import { markCheckinSeen } from "../today/Insights";
import { savePlace, takeStart } from "../../lib/place";
import { TAGS } from "../../lib/tags";
import {
  effectOf,
  nextDayChange,
  typicalSwing,
  actualRate,
  projectedGoalDate,
  weeklyAverages,
  weekdayPattern,
  daysSinceFirst,
} from "../../lib/weightAnalysis";
import { LineChart } from "../charts";
import { useCountUp } from "../../hooks/useCountUp";
import styles from "./WeightDetail.module.css";

// Full-screen "deeper look" at weight. Opened from the Weight card on Trends.
// Everything here is read-only maths on data you already logged.

export const ALCOHOL_MARK = { key: "alcohol", label: "Alcohol", emoji: "🍷" };

const RANGES = [
  { key: 14, label: "2 weeks" },
  { key: 30, label: "Month" },
  { key: 90, label: "3 months" },
  { key: "all", label: "All" },
];
const WEEKDAYS = [
  "Sundays",
  "Mondays",
  "Tuesdays",
  "Wednesdays",
  "Thursdays",
  "Fridays",
  "Saturdays",
];

const kg = (n, d = 1) => (n == null ? "—" : `${n.toFixed(d)} kg`);
const signed = (n, d = 1) => {
  if (n == null) return "—";
  const r = Number(n.toFixed(d)); // so −0.04 shows as ±0.0, not −0.0
  return `${r > 0 ? "+" : r < 0 ? "−" : "±"}${Math.abs(r).toFixed(d)}`;
};
const dayName = (key) =>
  key === todayKey()
    ? "Today"
    : parseKey(key).toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
      });

function Stat({ label, value, sub, tone }) {
  return (
    <div className={`${styles.stat} ${tone ? styles[tone] : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {sub && <small>{sub}</small>}
    </div>
  );
}

export default function WeightDetail({ wMap, aMap, metaMap, gMap, planSpec, onRedraw, onClose, burnData }) {
  const P = makePlan(planSpec);
  const burn = useMemo(() => (burnData ? realBurn(burnData) : { ready: false, loggedDays: 0 }), [burnData]);
  const capKcal = burnData?.settings?.calorie_cap ?? 1000;
  const today = todayKey();
  const [range, setRange] = useState(30);
  const [show, setShow] = useState({ daily: true, avg: true, plan: true });
  const [sel, setSel] = useState(null);
  const [wi, setWi] = useState({ steps: 0, kcal: 0 }); // what-if sliders
  const [confirmRedraw, setConfirmRedraw] = useState(false);
  const [redrawn, setRedrawn] = useState(false);
  const [editing, setEditing] = useState(false); // Edit plan panel
  const [form, setForm] = useState({ pace: "", goal: "" });
  const [planMsg, setPlanMsg] = useState(null);
  const planCardRef = useRef(null);
  const planOn = !P.hidden;
  // keep this screen's scroll across a refresh
  const screenRef = useRef(null);
  useEffect(() => {
    const el = screenRef.current;
    const y = takeStart("weightScroll");
    if (el && y) requestAnimationFrame(() => setTimeout(() => (el.scrollTop = y), 80));
    let t = null;
    const onScroll = () => {
      clearTimeout(t);
      t = setTimeout(() => savePlace({ weightScroll: Math.round(el.scrollTop) }), 150);
    };
    el?.addEventListener("scroll", onScroll, { passive: true });
    return () => el?.removeEventListener("scroll", onScroll);
  }, []);

  // lock page scroll while open + close on Escape (runs once, so closing always restores scroll)
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const allDays = useMemo(() => daysSinceFirst(wMap, today), [wMap, today]);
  const past = useMemo(
    () => (range === "all" ? allDays : lastNDays(range)),
    [range, allDays],
  );
  // a little of the plan ahead (a third of the range, at most a month)
  const ahead = P.hidden ? 0 : Math.min(30, Math.max(5, Math.round(past.length / 3)));
  const days = useMemo(
    () => [
      ...past,
      ...Array.from({ length: ahead }, (_, i) => addDays(today, i + 1)),
    ],
    [past, ahead, today],
  );
  const todayIdx = days.indexOf(today);

  const values = days.map((d) => wMap[d] ?? null);
  const avg = useMemo(
    () =>
      rollingWeight(wMap, days).map((v, i) => (days[i] <= today ? v : null)),
    [wMap, days, today],
  );
  const plan = days.map((d) => (planOn ? P.plannedWeight(d) : null));
  const band = days.map((d) => {
    const b = planOn ? P.planBand(d) : null;
    const room = periodAllowance(metaMap, d).band;
    return b && room ? { ...b, hi: b.hi + room } : b;
  });
  const isDrink = (d) => aMap[d] === false;
  const marks = days.map((d) => [
    ...(isDrink(d) ? [ALCOHOL_MARK] : []),
    ...(metaMap[d]?.tags ?? [])
      .map((t) => TAGS.find((x) => x.key === t))
      .filter(Boolean),
  ]);

  // ---- numbers for this range
  const inRange = past.map((d) => wMap[d]).filter((v) => v != null);
  const [avgNow, avgWeekAgo] = rollingWeight(wMap, [today, addDays(today, -7)]);
  const weekChange = avgNow != null && avgWeekAgo != null ? avgNow - avgWeekAgo : null;
  const firstAvg = avg.find((v) => v != null);
  const change = avgNow != null && firstAvg != null ? avgNow - firstAvg : null;
  // your pace: only since the plan started (see paceSincePlan); null until 3 weeks in
  const pace = paceSincePlan(wMap, planSpec, today);
  const rate = pace.rate;
  const atPace = projectedGoalDate(avgNow, rate, today, P.goalWeight);
  const planDate = P.goalDate;
  const planToday = planOn ? P.plannedWeight(today) : null;
  const gap = avgNow != null && planToday != null ? avgNow - planToday : null;
  const gapL = planGapLabel(gap, periodAllowance(metaMap, today));
  const heroAvg = useCountUp(avgNow, { from: avgNow != null ? avgNow + 1.5 : 0, decimals: 1 });
  const swing = typicalSwing(wMap, allDays);

  // what-if + redraw preview
  const baseRate = rate ?? P.weeklyRate;
  // What-if starts from what you actually do: your average steps and calories over the last 2 weeks
  const usual = useMemo(() => {
    const m = burnData ? dayMaps(burnData) : { st: {}, cal: {} };
    const last = Array.from({ length: 14 }, (_, i) => addDays(today, -(i + 1)));
    const avgOf = (map, ok) => {
      const v = last.map((d) => map[d]).filter(ok);
      return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
    };
    const st = avgOf(m.st, (v) => v > 0);
    const cal = avgOf(m.cal, (v) => v != null && v > 0);
    return {
      steps: Math.round((st ?? burnData?.settings?.step_goal ?? 3000) / 500) * 500,
      kcal: Math.round((cal ?? capKcal) / 50) * 50,
      stepsReal: st != null,
      kcalReal: cal != null,
    };
  }, [burnData, today, capKcal]);
  const wiOut = whatIf({ baseRate, avgNow, today, goalWeight: P.goalWeight, stepsDelta: wi.steps, kcalDelta: wi.kcal });
  const proposedDate =
    rate != null && avgNow != null && rate < -0.05
      ? makePlan(redrawPlan(P.spec, { today, startWeight: avgNow, ratePerWeek: rate })).goalDate
      : null;

  // ---- Edit plan: your own weekly pace + goal
  const openEdit = () => {
    setForm({ pace: Math.abs(P.weeklyRate).toFixed(2).replace(/0$/, ""), goal: String(P.goalWeight) });
    setPlanMsg(null);
    setEditing(true);
    setTimeout(() => planCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };
  const paceNum = Math.abs(parseFloat(String(form.pace).replace("−", "-")));
  const goalNum = parseFloat(form.goal);
  const formOk = paceNum >= 0.05 && paceNum <= 1.5 && goalNum >= 40 && goalNum <= 150;
  const draftKeep = formOk ? customPlan(P.spec, { weeklyRate: -paceNum, goalWeight: goalNum }) : null;
  const draftRestart =
    formOk && avgNow != null
      ? customPlan(P.spec, { weeklyRate: -paceNum, goalWeight: goalNum, restart: true, today, startWeight: avgNow })
      : null;
  const keepDate = draftKeep ? makePlan(draftKeep).goalDate : null;
  const restartDate = draftRestart ? makePlan(draftRestart).goalDate : null;
  const [saving, setSaving] = useState(false);
  const savePlan = async (next, msg) => {
    setSaving(true);
    const res = await onRedraw(next);
    setSaving(false);
    if (res && res.ok === false) {
      setPlanMsg(res.message);
      return; // keep the panel open so nothing typed is lost
    }
    setEditing(false);
    setPlanMsg(msg);
  };

  // ---- what moves your weight (uses all your data, not just this range)
  const effects = useMemo(() => {
    const rows = [
      { ...ALCOHOL_MARK, test: (d) => aMap[d] === false },
      {
        key: "gym",
        label: "Gym day",
        emoji: "🏋️",
        test: (d) => Boolean(gMap[d]),
      },
      ...TAGS.map((t) => ({
        ...t,
        test: (d) => (metaMap[d]?.tags ?? []).includes(t.key),
      })),
    ];
    return rows
      .map((r) => ({ ...r, ...effectOf(wMap, allDays, r.test) }))
      .filter((r) => r.n > 0);
  }, [wMap, aMap, gMap, metaMap, allDays]);
  const normal =
    effects[0]?.normal ?? effectOf(wMap, allDays, () => false).normal;

  const weeks = useMemo(
    () => weeklyAverages(wMap, allDays).slice(0, 8),
    [wMap, allDays],
  );
  const pattern = useMemo(() => weekdayPattern(wMap, allDays), [wMap, allDays]);

  // ---- readout for the tapped day (or today)
  const ri = sel ?? todayIdx;
  const rd = days[ri];
  const parts = [];
  if (rd) {
    parts.push(
      values[ri] == null ? "no weigh-in" : `weighed ${values[ri].toFixed(1)}`,
    );
    if (avg[ri] != null) parts.push(`avg ${avg[ri].toFixed(1)}`);
    if (plan[ri] != null) parts.push(`plan ${plan[ri].toFixed(1)}`);
    if (isDrink(rd)) {
      const c = nextDayChange(wMap, rd);
      parts.push(`🍷 alcohol${c != null ? ` · next day ${signed(c)} kg` : ""}`);
    }
    const tagText = (metaMap[rd]?.tags ?? [])
      .map((t) => TAGS.find((x) => x.key === t))
      .filter(Boolean);
    if (tagText.length)
      parts.push(tagText.map((t) => `${t.emoji} ${t.label}`).join(", "));
  }

  const toggle = (k) => setShow((s) => ({ ...s, [k]: !s[k] }));

  return createPortal(
    <div
      ref={screenRef}
      className={styles.screen}
      role="dialog"
      aria-modal="true"
      aria-label="Weight, deeper look"
    >
      <div className={styles.inner}>
        <header className={styles.top}>
          <button
            className={styles.back}
            onClick={onClose}
            aria-label="Back to Trends"
          >
            ‹
          </button>
          <div className={styles.topText}>
            <h1>Weight</h1>
            <p>A deeper look</p>
          </div>
          {onRedraw && (
            <button className={styles.editBtn} onClick={openEdit}>
              Edit plan
            </button>
          )}
        </header>

        {/* Hero: the one number that matters, with the two facts that give it meaning */}
        <section className={styles.hero}>
          <div className={styles.heroNum}>
            <span className={styles.heroValue}>{heroAvg == null ? "—" : heroAvg.toFixed(1)}</span>
            <span className={styles.heroUnit}>kg</span>
          </div>
          <p className={styles.heroSub}>
            7-day average
            {weekChange != null && (
              <>
                {" · "}
                <b className={weekChange < -0.05 ? styles.heroGood : ""}>
                  {Math.abs(weekChange) < 0.05 ? "steady" : `${signed(weekChange)} kg`}
                </b>{" "}
                this week
              </>
            )}
            {gap != null && (
              <>
                {" · "}
                <b className={gapL.tone === "good" ? styles.heroGood : styles.heroWarn}>
                  {gapL.text.startsWith("on plan") ? "on track" : gapL.text}
                </b>
              </>
            )}
          </p>
        </section>

        <div className={styles.ranges} role="tablist">
          {RANGES.map((r) => (
            <button
              key={r.key}
              role="tab"
              aria-selected={range === r.key}
              className={range === r.key ? styles.on : ""}
              onClick={() => {
                setRange(r.key);
                setSel(null);
              }}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className={styles.split}>
          <section className={`${styles.card} ${styles.chartCard}`}>
            <div className={styles.layers}>
              <button
                className={show.daily ? styles.layerOn : ""}
                onClick={() => toggle("daily")}
                aria-pressed={show.daily}
              >
                <i className={styles.swDaily} /> Daily
              </button>
              <button
                className={show.avg ? styles.layerOn : ""}
                onClick={() => toggle("avg")}
                aria-pressed={show.avg}
              >
                <i className={styles.swAvg} /> 7-day average
              </button>
              {planOn && (
                <button
                  className={show.plan ? styles.layerOn : ""}
                  onClick={() => toggle("plan")}
                  aria-pressed={show.plan}
                >
                  <i className={styles.swPlan} /> Plan
                </button>
              )}
            </div>
            <p className={styles.readout}>
              {rd && (
                <>
                  <strong>{dayName(rd)}</strong> · {parts.join(" · ")}
                </>
              )}
            </p>
            <LineChart
              days={days}
              values={values}
              avg={avg}
              plan={plan}
              band={band}
              marks={marks}
              todayIndex={todayIdx}
              color="var(--accent-2)"
              planColor="var(--accent)"
              sel={sel}
              onSel={setSel}
              show={{ ...show, plan: planOn && show.plan }}
            />
            <p className={styles.tip}>
              Tap a day to see its numbers. 🍷 (or a wine-coloured dot on long
              ranges) marks days you drank.
            </p>
          </section>

          <div className={styles.stats}>
            <Stat
              label={
                range === "all" ? "Change since start" : "Change in this range"
              }
              value={change == null ? "—" : `${signed(change)} kg`}
              tone={change != null && change < -0.05 ? "good" : null}
            />
            <Stat
              label="Your pace"
              value={rate == null ? "Too early" : `${signed(rate, 2)} kg/wk`}
              sub={
                rate == null
                  ? `${pace.daysIn} of ${PACE_MIN_DAYS} days on the plan${planOn ? ` · plan ${signed(P.weeklyRate, 2)}` : ""}`
                  : `since ${shortLabel(pace.daysIn > 28 ? addDays(today, -28) : pace.from)}${planOn ? ` · plan ${signed(P.weeklyRate, 2)}` : ""}`
              }
            />
            {planOn && (
              <Stat
                label="vs plan"
                value={gapL.text.startsWith("on plan") ? "On track" : gapL.text}
                sub={`on track = within ±${ON_TRACK_KG} kg`}
                tone={gapL.tone}
              />
            )}
            <Stat
              label={`${P.goalWeight} kg at your pace`}
              value={
                atPace
                  ? shortLabel(atPace)
                  : rate == null
                    ? "Too early"
                    : "—"
              }
              sub={planOn && planDate ? `plan says ${shortLabel(planDate)}` : null}
            />
            <Stat
              label="Lowest · highest"
              value={
                inRange.length
                  ? `${Math.min(...inRange).toFixed(1)} · ${Math.max(...inRange).toFixed(1)}`
                  : "—"
              }
              sub="daily weigh-ins in this range"
            />
            <Stat
              label="Normal daily swing"
              value={swing == null ? "—" : `±${swing.toFixed(1)} kg`}
              sub="water moving, not fat"
            />
            <Stat
              label="Weigh-ins"
              value={`${inRange.length} of ${past.length} days`}
            />
          </div>
        </div>

        <section className={styles.card}>
          <h2>What moves your weight</h2>
          <p className={styles.note}>
            Next-morning change after each kind of day, from all your weigh-ins.
            On ordinary days it's{" "}
            <strong>{normal == null ? "—" : `${signed(normal)} kg`}</strong>.
          </p>
          {effects.length === 0 ? (
            <p className={styles.empty}>
              Nothing to compare yet. Log alcohol check-ins and day tags
              alongside your weigh-ins, and this fills in.
            </p>
          ) : (
            <ul className={styles.effects}>
              {effects.map((e) => {
                const up =
                  e.avg != null && normal != null ? e.avg - normal : null;
                return (
                  <li key={e.key}>
                    <span className={styles.effEmoji}>{e.emoji}</span>
                    <div>
                      <strong>{e.label}</strong>
                      <small>
                        {e.n} {e.n === 1 ? "time" : "times"}
                        {e.settleDays != null &&
                        e.avg > 0.1 &&
                        up != null &&
                        up > 0.1
                          ? ` · usually back down in ~${e.settleDays} ${e.settleDays === 1 ? "day" : "days"}`
                          : ""}
                        {e.n < 3 ? " · early read" : ""}
                      </small>
                    </div>
                    <span
                      className={`${styles.effVal} ${up != null && up > 0.15 ? styles.effUp : up != null && up < -0.15 ? styles.effDown : ""}`}
                    >
                      {signed(e.avg)} kg
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          <p className={styles.note}>
            A jump the morning after is mostly water (alcohol, salt and hormones
            all hold onto it). It usually settles in a few days. The 7-day
            average is the number to trust.
          </p>
        </section>

        {/* ---------- Your real burn ---------- */}
        <section className={styles.card}>
          <h2>Your real burn</h2>
          {!burn.ready ? (
            <p className={styles.empty}>
              {burn.noWeight
                ? "Needs a few weigh-ins at the start and end of the last few weeks."
                : `Needs about 2 weeks of food logs with weigh-ins. You have ${burn.loggedDays} of the last 28 days logged.`}{" "}
              Then Ember can work out what your body actually uses a day.
            </p>
          ) : (
            <>
              <div className={styles.burnRow}>
                <div className={styles.burnNum}>
                  <span>{burn.burn.toLocaleString("en-IN")}</span>
                  <small>kcal a day</small>
                </div>
                <p className={styles.note}>
                  Over {burn.days} days you ate about <strong>{burn.intake.toLocaleString("en-IN")} kcal</strong> a day and your
                  average moved <strong>{signed(burn.kgChange)} kg</strong>. That points to your body using about{" "}
                  <strong>{burn.burn.toLocaleString("en-IN")} kcal</strong> a day, gym included.
                </p>
              </div>
              <p className={styles.note} style={{ marginTop: 10 }}>
                Eating exactly your {capKcal.toLocaleString("en-IN")} cap at this burn would mean about{" "}
                <strong>{signed(burn.capRate, 2)} kg/week</strong>.
                {burn.looksLow
                  ? " This number looks low, which usually means some food or drinks weren't logged. Ember can only count what's in the app."
                  : ""}
              </p>
            </>
          )}
        </section>

        {/* ---------- What if ---------- */}
        <section className={styles.card}>
          <h2>What if…</h2>
          <p className={styles.note}>
            "What would happen if I walked more or ate a bit less, every day?" Drag and watch the pace and the date
            change. Nothing here is saved.{" "}
            {rate != null
              ? "It starts from your real pace since the plan began."
              : `It starts from your plan's pace (${signed(P.weeklyRate, 2)} kg/week), because you've only been on the plan ${pace.daysIn} days. After ${PACE_MIN_DAYS} days it switches to your real pace.`}
          </p>
          <div className={styles.sliders}>
            <label>
              <span>
                Steps{" "}
                <b>
                  {(usual.steps + wi.steps).toLocaleString("en-IN")} a day
                  {wi.steps === 0 ? " · as now" : ""}
                </b>
              </span>
              <input
                type="range"
                min={Math.max(0, usual.steps - 2000)}
                max={usual.steps + 6000}
                step={500}
                value={usual.steps + wi.steps}
                onChange={(e) => setWi((w) => ({ ...w, steps: Number(e.target.value) - usual.steps }))}
                aria-label="Steps a day"
              />
              <small className={styles.usual}>
                {usual.stepsReal ? `You usually walk about ${usual.steps.toLocaleString("en-IN")}` : "Starts from your step goal"}
              </small>
            </label>
            <label>
              <span>
                Calories{" "}
                <b>
                  {(usual.kcal + wi.kcal).toLocaleString("en-IN")} kcal a day
                  {wi.kcal === 0 ? " · as now" : ""}
                </b>
              </span>
              <input
                type="range"
                min={Math.max(500, usual.kcal - 300)}
                max={usual.kcal + 300}
                step={50}
                value={usual.kcal + wi.kcal}
                onChange={(e) => setWi((w) => ({ ...w, kcal: Number(e.target.value) - usual.kcal }))}
                aria-label="Calories a day"
              />
              <small className={styles.usual}>
                {usual.kcalReal ? `You usually eat about ${usual.kcal.toLocaleString("en-IN")} kcal` : "Starts from your calorie cap"}
              </small>
            </label>
          </div>
          <div className={styles.whatIfOut}>
            <div>
              <span>Pace</span>
              <strong>{signed(wiOut.rate, 2)} kg/wk</strong>
              <small>now {signed(baseRate, 2)}</small>
            </div>
            <div>
              <span>{P.goalWeight} kg by</span>
              <strong>{wiOut.goalDate ? shortLabel(wiOut.goalDate) : wiOut.rate >= -0.02 ? "Not at this pace" : "—"}</strong>
              <small>{atPace ? `now ${shortLabel(atPace)}` : planDate ? `plan ${shortLabel(planDate)}` : ""}</small>
            </div>
            {(wi.steps !== 0 || wi.kcal !== 0) && (
              <button className={styles.reset} onClick={() => setWi({ steps: 0, kcal: 0 })}>
                Reset
              </button>
            )}
          </div>
        </section>

        {/* ---------- Your plan: edit, restart, show/hide, check-in ---------- */}
        <section className={styles.card} ref={planCardRef}>
          <div className={styles.planHead}>
            <h2>Your plan</h2>
            {onRedraw && (
              <label className={styles.switchRow}>
                <span>Show plan</span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={planOn}
                  onChange={async (e) => {
                    setEditing(false);
                    const res = await onRedraw({ ...P.spec, hidden: !e.target.checked });
                    setPlanMsg(res && res.ok === false ? res.message : null);
                  }}
                />
                <i className={styles.switch} aria-hidden="true" />
              </label>
            )}
          </div>
          {!planOn && planMsg && <p className={styles.empty}>{planMsg}</p>}
          {!planOn ? (
            <p className={styles.note}>
              The plan line and "vs plan" are hidden, so it's just your weigh-ins. Your plan is still saved; turn it
              back on any time.
            </p>
          ) : (
          <>
          <p className={styles.summary}>
            <strong>{signed(P.weeklyRate, 2)} kg/week</strong>
            {P.custom ? " (your pace)" : " (slows a little as you lose)"} · goal <strong>{P.goalWeight} kg</strong>
            {planDate ? (
              <>
                {" "}· reaches it around <strong>{shortLabel(planDate)}</strong>
              </>
            ) : null}
          </p>
          {planMsg && <p className={styles.empty}>{planMsg}</p>}
          {onRedraw && !editing && (
            <button className={styles.redraw} onClick={openEdit}>
              Edit plan
            </button>
          )}
          {editing && (
            <div className={styles.editPanel}>
              <div className={styles.editFields}>
                <label>
                  <span>Weekly pace</span>
                  <div className={styles.inputWrap}>
                    <b>−</b>
                    <input
                      inputMode="decimal"
                      value={form.pace}
                      onChange={(e) => setForm((f) => ({ ...f, pace: e.target.value }))}
                      aria-label="Kilos to lose per week"
                    />
                    <em>kg/week</em>
                  </div>
                </label>
                <label>
                  <span>Goal weight</span>
                  <div className={styles.inputWrap}>
                    <input
                      inputMode="decimal"
                      value={form.goal}
                      onChange={(e) => setForm((f) => ({ ...f, goal: e.target.value }))}
                      aria-label="Goal weight in kg"
                    />
                    <em>kg</em>
                  </div>
                </label>
              </div>
              <div className={styles.paceChips}>
                {[0.25, 0.4, 0.5, 0.65].map((v) => (
                  <button
                    key={v}
                    className={paceNum === v ? styles.layerOn : ""}
                    onClick={() => setForm((f) => ({ ...f, pace: String(v) }))}
                  >
                    −{v}
                  </button>
                ))}
              </div>
              <p className={styles.editPreview}>
                {!formOk
                  ? "Enter a pace between 0.05 and 1.5 kg/week and a goal weight."
                  : avgNow != null && goalNum >= avgNow
                    ? "That goal is at or above your current average."
                    : (
                      <>
                        Keeping the start ({shortLabel(P.spec.start_date)}, {P.spec.start_weight} kg): goal around{" "}
                        <strong>{keepDate ? shortLabel(keepDate) : "—"}</strong>.
                        {draftRestart && (
                          <>
                            {" "}Restarting today from {avgNow.toFixed(1)} kg: around{" "}
                            <strong>{restartDate ? shortLabel(restartDate) : "—"}</strong>.
                          </>
                        )}
                        {paceNum > 1 ? " Faster than 1 kg a week is hard to keep up on a low intake." : ""}
                      </>
                    )}
              </p>
              {planMsg && <p className={styles.editPreview}><strong>{planMsg}</strong></p>}
              <div className={styles.confirmBtns}>
                <button
                  className={styles.redraw}
                  disabled={!formOk || saving}
                  onClick={() => savePlan(draftKeep, "Plan saved. The dashed line now follows your pace.")}
                >
                  Save plan
                </button>
                <button
                  className={styles.restartBtn}
                  disabled={!draftRestart || saving}
                  onClick={() =>
                    savePlan(draftRestart, `Plan restarted from today at ${avgNow.toFixed(1)} kg. Your weigh-ins are all still here.`)
                  }
                >
                  Restart from today
                </button>
                <button className={styles.reset} onClick={() => setEditing(false)}>
                  Cancel
                </button>
              </div>
              {avgNow == null && <p className={styles.tip}>Restart needs a weigh-in in the last week.</p>}
              <p className={styles.tip}>
                Restart starts the dashed line at your current 7-day average. No weigh-ins are deleted.
              </p>
            </div>
          )}
          <h3 className={styles.subhead}>Check-in</h3>
          <p className={styles.note}>
            The plan line was drawn on <strong>{shortLabel(P.spec.start_date)}</strong> from{" "}
            <strong>{P.spec.start_weight} kg</strong> at <strong>{P.custom ? `${signed(P.weeklyRate, 2)} kg/week` : `${P.spec.baseline_deficit} kcal/day`}</strong>
            {P.spec.revised_at ? ` (redrawn ${shortLabel(P.spec.revised_at)})` : ""}. Next check-in {shortLabel(nextCheckin(P.spec))}.
          </p>
          {redrawn ? (
            <p className={styles.empty}>Plan redrawn from today. The dashed line now starts where you are.</p>
          ) : !onRedraw ? null : rate == null || avgNow == null ? (
            <p className={styles.empty}>You can redraw the plan from your real pace once you've been on it for 3 weeks.</p>
          ) : rate >= -0.05 ? (
            <p className={styles.empty}>Your recent pace is flat, so there's no new line to draw yet. Keep the current plan for now.</p>
          ) : !confirmRedraw ? (
            <button className={styles.redraw} onClick={() => setConfirmRedraw(true)}>
              Redraw the plan from my pace
            </button>
          ) : (
            <div className={styles.confirm}>
              <p>
                New line: starts <strong>today at {avgNow.toFixed(1)} kg</strong>, at your pace of{" "}
                <strong>{signed(rate, 2)} kg/week</strong> (about {Math.round(Math.min(1000, Math.max(300, -rate * 7700 / 7)))} kcal/day).
                {proposedDate ? ` Reaches ${P.goalWeight} kg around ${shortLabel(proposedDate)}` : ""}
                {planDate ? `; the current plan says ${shortLabel(planDate)}` : ""}.
                {proposedDate && planDate && proposedDate > planDate
                  ? ` That moves your goal about ${Math.round((new Date(proposedDate) - new Date(planDate)) / (30.4 * 864e5))} months later.`
                  : ""}{" "}
                You can always go back to the original line in Settings → Weight plan.
              </p>
              <div className={styles.confirmBtns}>
                <button
                  className={styles.redraw}
                  onClick={() => {
                    const next = redrawPlan(P.spec, { today, startWeight: avgNow, ratePerWeek: rate });
                    onRedraw(next);
                    markCheckinSeen(`checkin-${nextCheckin(P.spec)}`);
                    setRedrawn(true);
                    setConfirmRedraw(false);
                  }}
                >
                  Yes, redraw
                </button>
                <button className={styles.reset} onClick={() => setConfirmRedraw(false)}>
                  Keep current plan
                </button>
              </div>
            </div>
          )}
          </>
          )}
        </section>

        {pattern && (
          <section className={styles.card}>
            <h2>Your week pattern</h2>
            <p className={styles.note}>
              {pattern.heavy.avg - pattern.light.avg < 0.25 ? (
                <>
                  Your weight barely changes by day of the week. Nice and
                  steady.
                </>
              ) : (
                <>
                  You tend to weigh most on{" "}
                  <strong>{WEEKDAYS[pattern.heavy.day]}</strong> (
                  {signed(pattern.heavy.avg)} kg) and least on{" "}
                  <strong>{WEEKDAYS[pattern.light.day]}</strong> (
                  {signed(pattern.light.avg)} kg), compared with the days around
                  them.
                </>
              )}
            </p>
          </section>
        )}

        {weeks.length > 0 && (
          <section className={styles.card}>
            <h2>Week by week</h2>
            <ul className={styles.weeks}>
              {weeks.map((w) => (
                <li key={w.start}>
                  <span>
                    {shortLabel(w.start)} – {shortLabel(addDays(w.start, 6))}
                  </span>
                  <strong>{w.avg.toFixed(1)} kg</strong>
                  <em
                    className={
                      w.change == null
                        ? ""
                        : w.change < -0.05
                          ? styles.down
                          : w.change > 0.05
                            ? styles.up
                            : ""
                    }
                  >
                    {w.change == null ? "first week" : `${signed(w.change)}`}
                  </em>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>,
    document.body,
  );
}
