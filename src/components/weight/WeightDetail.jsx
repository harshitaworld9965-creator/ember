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
import {
  plannedWeight,
  planBand,
  planGoalDate,
  planWeeklyRate,
  PLAN,
} from "../../lib/plan";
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

export default function WeightDetail({ wMap, aMap, metaMap, gMap, onClose }) {
  const today = todayKey();
  const [range, setRange] = useState(30);
  const [show, setShow] = useState({ daily: true, avg: true, plan: true });
  const [sel, setSel] = useState(null);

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
  const ahead = Math.min(30, Math.max(5, Math.round(past.length / 3)));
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
  const plan = days.map((d) => plannedWeight(d));
  const band = days.map((d) => planBand(d));
  const isDrink = (d) => aMap[d] === false;
  const marks = days.map((d) => [
    ...(isDrink(d) ? [ALCOHOL_MARK] : []),
    ...(metaMap[d]?.tags ?? [])
      .map((t) => TAGS.find((x) => x.key === t))
      .filter(Boolean),
  ]);

  // ---- numbers for this range
  const inRange = past.map((d) => wMap[d]).filter((v) => v != null);
  const avgNow = rollingWeight(wMap, [today])[0];
  const firstAvg = avg.find((v) => v != null);
  const change = avgNow != null && firstAvg != null ? avgNow - firstAvg : null;
  const rateDays = past.length < 21 ? lastNDays(21) : past;
  const rate = actualRate(wMap, rateDays);
  const atPace = projectedGoalDate(avgNow, rate, today);
  const planDate = planGoalDate();
  const planToday = plannedWeight(today);
  const gap = avgNow != null && planToday != null ? avgNow - planToday : null;
  const swing = typicalSwing(wMap, allDays);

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
          <div>
            <h1>Weight</h1>
            <p>A deeper look</p>
          </div>
        </header>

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
              <button
                className={show.plan ? styles.layerOn : ""}
                onClick={() => toggle("plan")}
                aria-pressed={show.plan}
              >
                <i className={styles.swPlan} /> Plan
              </button>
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
              show={show}
            />
            <p className={styles.tip}>
              Tap a day to see its numbers. 🍷 (or a wine-coloured dot on long
              ranges) marks days you drank.
            </p>
          </section>

          <div className={styles.stats}>
            <Stat label="Now (7-day avg)" value={kg(avgNow)} />
            <Stat
              label={
                range === "all" ? "Change since start" : "Change in this range"
              }
              value={change == null ? "—" : `${signed(change)} kg`}
              tone={change != null && change < -0.05 ? "good" : null}
            />
            <Stat
              label="Your pace"
              value={rate == null ? "—" : `${signed(rate, 2)} kg/wk`}
              sub={`plan ${signed(planWeeklyRate, 2)} kg/wk`}
            />
            <Stat
              label="vs plan"
              value={
                gap == null
                  ? "—"
                  : Math.abs(gap) < 0.1
                    ? "On track"
                    : gap < 0
                      ? `${(-gap).toFixed(1)} kg ahead`
                      : `${gap.toFixed(1)} kg behind`
              }
              tone={gap == null ? null : gap < 0.1 ? "good" : "warn"}
            />
            <Stat
              label={`${PLAN.GOAL_WEIGHT} kg at your pace`}
              value={
                atPace
                  ? shortLabel(atPace)
                  : rate == null
                    ? "Need more data"
                    : "—"
              }
              sub={planDate ? `plan says ${shortLabel(planDate)}` : null}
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
