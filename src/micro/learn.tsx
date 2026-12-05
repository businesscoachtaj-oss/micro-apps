// Learn to Lift. 12 short lessons for people new to the gym, with Totality's 3D exercise demos.
// CHANGED (5 Dec 2026, Taj: "surely you didn't think that was a good app, a blog post"): the lessons now end
// in the gym. Each lift lesson (squat, hip hinge, pushing, pulling) has a practice session on Training's
// workout screen (How to, the demo, History, the rest timer), with the lift in three versions from easiest
// up. How to warm up plays Training's full body warm-up, and Your first session is a whole beginner workout.
// Then "Your first 4 weeks": three sessions a week built from the lessons, ending with Session Complete.
// Free (Taj): the notes, the demos, the gym words, the beginner version of each lift (bodyweight squat,
// dumbbell deadlift, dumbbell bench press, lat pulldown) and the 4 week plan with those versions.
// Plus: every version of each lift (the plan moves up to them in weeks 3 and 4), new weights worked out after
// every workout, and how hard to push each set, the same as the plan apps.
import React from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import R from '../data/routines.json'
import { useExerciseMedia } from '../account'
import { useStore } from '../store'
import { Demo, WorkoutScreen, type Item, type Session } from '../engine/workout'
import { Finished } from '../engine/plan'
import { RoutinePlayer } from '../engine/player'
import { useStreak } from '../engine/streak'
import { Back, BigLink, C, Card, H, Header, Icon, ON, P, Row, Screen, Settings, T, TINT, UpgradeCard, lift, tint, usePro, useNav, useUpgrade } from './shared'

type Lesson = { title: string; mins: number; demos?: string[]; body: string[]; tips?: string[]; task: string; practice?: string[]; warmup?: boolean; first?: boolean }
const LESSONS: Lesson[] = [
  { title: 'Your first session', mins: 4, first: true, body: [
    'A good first session is short. Warm up for 5 to 10 minutes, do 4 or 5 exercises, and finish in under an hour.',
    'Pick weights that feel easy. The first few weeks are for learning the moves, not for testing yourself.',
    'Bring water and a towel, and write down what you did so next time you know where to start.'],
    tips: ['Two or three sessions a week is plenty to start', 'Leave feeling like you could have done more'],
    task: 'Plan your first session: one squat, one push, one pull, one hinge and one core exercise.' },
  { title: 'How to warm up', mins: 4, demos: ['Bodyweight Squat'], warmup: true, body: [
    'Start with 3 to 5 minutes of easy cardio on a bike or rower to warm your body up.',
    'Then move the joints you are about to use: hips and ankles before legs, shoulders and upper back before pushing and pulling.',
    'Finish with lighter sets of your first exercise, building up to your working weight.'],
    tips: ['An empty bar or light dumbbells for the first warm-up set', 'About 10 minutes in total'],
    task: 'Do 5 minutes on the bike, then 2 light sets of your first exercise before your next workout.' },
  { title: 'The squat', mins: 5, demos: ['Bodyweight Squat', 'Goblet Squat'], practice: ['Bodyweight Squat', 'Goblet Squat', 'Dumbbell Split Squat'], body: [
    'Learn it with no weight first. Then hold a dumbbell against your chest (the goblet squat), which helps you stay upright, and then work one leg at a time (the split squat).',
    'Feet a little wider than your hips, toes turned out slightly. Sit down between your heels and keep your chest up.',
    'Push the floor away through your whole foot to stand. Go as low as you can while your back stays straight.'],
    tips: ['Knees follow the direction of your toes', 'Breathe in at the top, hold it on the way down'],
    task: '3 sets of 10 to 15 bodyweight squats.' },
  { title: 'The hip hinge', mins: 5, demos: ['Dumbbell Deadlift', 'Romanian Deadlift'], practice: ['Dumbbell Deadlift', 'Romanian Deadlift', 'Hip Thrust'], body: [
    'The hinge works your hamstrings and glutes and teaches you to pick things up safely.',
    'Soft knees, then push your hips back like you are closing a car door with your bum. The weight slides down your thighs.',
    'Stop when you feel a stretch in your hamstrings, then drive your hips forward to stand tall.'],
    tips: ['Your back stays flat the whole way', 'Keep the weight close to your legs'],
    task: '3 sets of 10 dumbbell deadlifts.' },
  { title: 'Pushing', mins: 4, demos: ['Dumbbell Bench Press', 'Push-Up'], practice: ['Dumbbell Bench Press', 'Push-Up', 'Dumbbell Shoulder Press'], body: [
    'Pushing works your chest, shoulders and triceps. Start with the dumbbell bench press, then push-ups, then pressing overhead.',
    'Shoulder blades squeezed together and down, feet planted. Lower with control and press up without bouncing.'],
    tips: ['Elbows a little in from your sides, not flared out', 'Push-ups on a bench are easier, on the floor harder'],
    task: '3 sets of dumbbell bench press, 8 to 12 reps.' },
  { title: 'Pulling', mins: 4, demos: ['Lat Pulldown', 'Seated Cable Row'], practice: ['Lat Pulldown', 'Seated Cable Row', 'One-Arm Dumbbell Row'], body: [
    'Pulling works your back and biceps and balances out all the pushing.',
    'Lead with your elbows, not your hands. Squeeze your shoulder blades back at the end of every rep.'],
    tips: ['No leaning way back to move the weight', 'Slow on the way back'],
    task: '3 sets of lat pulldowns, 10 to 12 reps.' },
  { title: 'Sets, reps and rest', mins: 3, body: [
    'A rep is one lift. A set is a group of reps in a row. "3 x 10" means 3 sets of 10 reps.',
    'For building muscle, most sets land between 6 and 15 reps. Rest 1 to 2 minutes between sets of smaller exercises and 2 to 3 minutes for big lifts.',
    'About 10 to 20 hard sets for each muscle a week works well for most people.'],
    task: 'Use a rest timer in your next workout.' },
  { title: 'How hard to push', mins: 3, body: [
    'Reps in reserve (RIR) is how many more reps you could have done. Stop a set with 2 reps left and that is 2 RIR.',
    'Most sets should end with 1 to 3 reps left in you. Close enough to failure to grow, far enough to keep your form.',
    'Going to complete failure every set makes you more tired without much more muscle.'],
    task: 'After each set, guess how many reps you had left.' },
  { title: 'How to add weight', mins: 3, body: [
    'Getting stronger means doing a little more over time. This is called progressive overload.',
    'Work in a rep range like 8 to 12. When you hit 12 on every set with good form, add a little weight and start again at 8.',
    'Small jumps win: 2.5 kg on big lifts, 1 to 2 kg on dumbbells.'],
    task: 'Write down your weights and reps so you can beat them next week.' },
  { title: 'Machines, free weights and cables', mins: 3, demos: ['Chest Press Machine'], body: [
    'Machines guide the movement, so they are easy to learn and good for working one muscle hard.',
    'Free weights make you control the weight yourself, which works more muscles at once. Cables keep the muscle working through the whole rep.',
    'A good plan uses all three.'],
    task: 'Try one machine, one free weight and one cable exercise this week.' },
  { title: 'Gym etiquette', mins: 2, body: [
    'Put weights back where they came from and wipe down benches and machines when you are done.',
    'Ask if you can work in when someone is resting on a machine you need. Most people are happy to share.',
    'Keep the space in front of the dumbbell rack clear so people can reach the weights.'],
    task: 'Rack your weights and wipe down your bench after every exercise.' },
  { title: 'Recovery', mins: 3, body: [
    'Muscle is built when you rest, not while you train. Sleep 7 to 9 hours where you can.',
    'Eat enough protein, around 1.6 g for each kg of body weight a day suits most people who lift.',
    'Feeling sore a day or two after a new workout is normal. It gets less as your body gets used to it.'],
    task: 'Plan at least one full rest day between hard sessions for the same muscles.' },
]
const WORDS: [string, string][] = [
  ['Rep', 'One lift, from start to finish.'], ['Set', 'A group of reps done in a row.'],
  ['RIR', 'Reps in reserve. How many more reps you could have done.'], ['Failure', 'When you cannot do another rep with good form.'],
  ['Compound', 'An exercise that works several joints and muscles, like a squat.'], ['Isolation', 'An exercise for one muscle, like a bicep curl.'],
  ['Superset', 'Two exercises back to back with no rest between them.'], ['Progressive overload', 'Doing a little more over time: more weight, reps or sets.'],
  ['Deload', 'An easier week to let your body recover.'], ['PR', 'Personal record. Your best lift so far.'],
  ['1RM', 'One rep max. The most you can lift for a single rep.'], ['Tempo', 'How fast you lift and lower, like 3 seconds down.'],
  ['Working set', 'A set at your real weight, after the warm-up sets.'], ['DOMS', 'The soreness you feel a day or two after training.'],
]


const WARMUP = (R as any).warmups.find((w: any) => w.key === 'wu-full')
const LIFTS = { squat: LESSONS[2].practice!, hinge: LESSONS[3].practice!, push: LESSONS[4].practice!, pull: LESSONS[5].practice! }
const item = (name: string, step = 0): Item => ({ name, sets: 3, reps: /Bodyweight|Push-Up/.test(name) ? '10-15' : name === 'Plank' ? '20-30 s' : '8-12', rest: step ? 120 : 90, effort: 'main' })
const FIRST: Item[] = [item(LIFTS.squat[0]), item(LIFTS.hinge[0]), item(LIFTS.push[0]), item(LIFTS.pull[0]), { ...item('Plank'), sets: 2 }]

// Your first 4 weeks: A and B take turns, three a week (A B A, then B A B). Free stays on the beginner
// versions; Plus moves up to the second version of each lift in weeks 3 and 4.
type PlanState = { week: number; done: number; finished?: boolean }
const RIR_BY_WEEK = [3, 2, 2, 1]
function planSession(week: number, n: number, pro: boolean): { name: string; items: Item[] } {
  const a = (week % 2 === 1) === (n % 2 === 0)
  const step = pro && week >= 3 ? 1 : 0
  return a
    ? { name: `Week ${week}, session ${n + 1}`, items: [item(LIFTS.squat[step], step), item(LIFTS.push[step], step), item(LIFTS.pull[step], step), item('Plank')] }
    : { name: `Week ${week}, session ${n + 1}`, items: [item(LIFTS.hinge[step], step), item(LIFTS.push[step === 1 ? 2 : 0], step), item(LIFTS.pull[step === 1 ? 2 : 0], step), item('Dead Bug')] }
}

const card = { backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card } as const
const pill = (text: string) => (
  <View style={{ backgroundColor: tint(C, 0.12), borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' }}>
    <Text style={{ fontSize: 11, fontWeight: '800', color: C, letterSpacing: 0.4 }}>{text}</Text>
  </View>
)
function BigButton({ text, onPress }: { text: string; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} accessibilityRole="button"
      style={{ marginTop: 14, backgroundColor: C, borderRadius: 12, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, ...lift.button(C) }}>
      <Icon name="Play" size={18} colour={ON} />
      <Text style={{ color: ON, fontSize: 16, fontWeight: '800' }}>{text}</Text>
    </TouchableOpacity>
  )
}

/** Opens Training's workout screen, then Session Complete. */
function useStartWorkout() {
  const nav = useNav()
  const { pro } = usePro()
  return (title: string, items: Item[], rir: number, after?: () => void) =>
    nav.push(<WorkoutScreen title={title} items={items} rir={pro ? { main: rir } : null} warmup={WARMUP}
      onFinish={(s: Session, prs) => { nav.pop(); after?.(); nav.push(<Finished session={s} prs={prs} />) }} />)
}

export default function Learn() {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const start = useStartWorkout()
  const [done] = useStore<number[]>('done', [])
  const [plan, setPlan] = useStore<PlanState>('plan4', { week: 1, done: 0 })
  const [sessions] = useStore<Session[]>('sessions', [])
  const next = LESSONS.findIndex((_, i) => !done.includes(i))
  const open = (i: number) => nav.push(<LessonScreen i={i} />)
  const s = planSession(plan.week, plan.done, pro)
  const { card: streakCard, modals } = useStreak([...new Set(sessions.map((x) => x.day))], { title: 'Workout Streak', nudge: (n) => `Train today to keep your ${n} day streak` })
  const finishPlanSession = () => setPlan((p) => (p.done + 1 >= 3 ? (p.week >= 4 ? { week: 4, done: 3, finished: true } : { week: p.week + 1, done: 0 }) : { ...p, done: p.done + 1 }))
  return (
    <View style={{ flex: 1, backgroundColor: T.bg }}>
      <Screen>
        <Header title="Learn to Lift" sub={`${done.length} of ${LESSONS.length} lessons done`} onSettings={() => nav.push(<Settings />)} />
        {/* Training's today card (Pill, title, minutes and the start button) */}
        {next >= 0 ? (
          <View style={card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              {pill(`LESSON ${next + 1} OF ${LESSONS.length}`)}
              <Text style={{ fontSize: 12.5, color: T.muted, fontWeight: '600' }}>About {LESSONS[next].mins} min{LESSONS[next].practice || LESSONS[next].first || LESSONS[next].warmup ? ' + practice' : ''}</Text>
            </View>
            <Text style={{ fontSize: 24, fontWeight: '800', color: T.ink, marginTop: 10 }}>{LESSONS[next].title}</Text>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: tint(C, 0.15), marginTop: 12 }}>
              <View style={{ width: `${(done.length / LESSONS.length) * 100}%`, height: 6, borderRadius: 3, backgroundColor: C }} />
            </View>
            <BigButton text={done.length ? 'Next lesson' : 'Start the first lesson'} onPress={() => open(next)} />
          </View>
        ) : null}

        {/* Your first 4 weeks */}
        <View style={card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            {pill(plan.finished ? 'ALL 4 WEEKS DONE' : `WEEK ${plan.week} OF 4`)}
            <Text style={{ fontSize: 12.5, color: T.muted, fontWeight: '600' }}>3 sessions a week</Text>
          </View>
          <Text style={{ fontSize: 20, fontWeight: '800', color: T.ink, marginTop: 10 }}>Your first 4 weeks</Text>
          {plan.finished ? (
            <Text style={{ fontSize: 14, color: T.muted, marginTop: 4, lineHeight: 20 }}>That is the beginner plan done. Totality Training has full plans to keep you going.</Text>
          ) : (
            <>
              <Text style={{ fontSize: 13.5, color: T.muted, marginTop: 2 }}>Next: session {plan.done + 1} of 3</Text>
              <View style={{ marginTop: 10, gap: 6 }}>
                {s.items.map((it, i) => (
                  <View key={it.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: T.bg, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 11, fontWeight: '800', color: T.ink }}>{i + 1}</Text></View>
                    <Text style={{ flex: 1, fontSize: 14, fontWeight: '700', color: T.ink }}>{it.name}</Text>
                    <Text style={{ fontSize: 12.5, color: T.muted }}>{it.sets} x {it.reps}</Text>
                  </View>
                ))}
              </View>
              <BigButton text={plan.week === 1 && plan.done === 0 ? 'Start week 1' : 'Start session'} onPress={() => start(s.name, s.items, RIR_BY_WEEK[plan.week - 1], finishPlanSession)} />
              {!pro && plan.week >= 3 ? (
                <TouchableOpacity onPress={() => upgrade('Every version of each lift')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
                  <Icon name="Lock" size={12} colour={T.muted} />
                  <Text style={{ fontSize: 12.5, color: T.muted }}>On Plus, weeks 3 and 4 move up to goblet squats, Romanian deadlifts and more.</Text>
                </TouchableOpacity>
              ) : null}
            </>
          )}
        </View>
        {sessions.length ? streakCard : null}

        <Card pad={6}>
          {LESSONS.map((l, i) => {
            const isDone = done.includes(i)
            return (
              <Row key={l.title} last={i === LESSONS.length - 1} onPress={() => open(i)} style={{ paddingHorizontal: 10 }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: isDone ? C : i === next ? '#fff' : T.bg, borderWidth: i === next && !isDone ? 2 : 0, borderColor: C, alignItems: 'center', justifyContent: 'center' }}>
                  {isDone ? <Icon name="Check" size={14} colour={ON} /> : <Text style={{ color: i === next ? C : T.ink, fontWeight: '800', fontSize: 12 }}>{i + 1}</Text>}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: T.ink }}>{l.title}</Text>
                  {l.practice || l.first || l.warmup ? <Text style={{ fontSize: 11.5, color: C, fontWeight: '700', marginTop: 1 }}>{l.warmup ? 'With the warm-up to follow' : l.first ? 'With your first workout' : 'With a practice session'}</Text> : null}
                </View>
                <Text style={{ fontSize: 12.5, color: T.muted }}>{l.mins} min</Text>
              </Row>
            )
          })}
        </Card>
        <Card onPress={() => nav.push(<Words />)}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="BookOpen" size={20} colour={C} />
            <Text style={{ flex: 1, fontWeight: '800', color: T.ink }}>The gym words, explained</Text>
            <Icon name="ChevronRight" size={16} colour={T.muted} />
          </View>
        </Card>
        {!pro ? <UpgradeCard onPress={() => upgrade()} /> : null}
        <BigLink />
      </Screen>
      {modals}
    </View>
  )
}

function LessonScreen({ i }: { i: number }) {
  const nav = useNav()
  const upgrade = useUpgrade()
  const { pro } = usePro()
  const start = useStartWorkout()
  const l = LESSONS[i]
  const media = useExerciseMedia([...(l.demos ?? []), ...(l.practice ?? [])])
  const [, setDone] = useStore<number[]>('done', [])
  const markDone = () => setDone((d) => (d.includes(i) ? d : [...d, i]))
  return (
    <Screen>
      <Back title={`Lesson ${i + 1}`} sub={`About ${l.mins} minutes`} />
      <Text style={{ fontSize: 28, fontWeight: '800', color: T.ink }}>{l.title}</Text>
      {(l.demos ?? []).slice(0, 1).map((d) => (
        <View key={d}>
          <Demo media={media[d]} h={240} />
          <Text style={{ color: C, fontWeight: '800', marginTop: 6 }}>3D demo: {d}</Text>
        </View>
      ))}
      {l.body.map((b) => <P key={b} style={{ fontSize: 16, lineHeight: 24 }}>{b}</P>)}
      {l.tips ? <Card style={{ backgroundColor: tint(C, 0.07) }}>{l.tips.map((t) => <View key={t} style={{ flexDirection: 'row', gap: 8, paddingVertical: 3 }}><Icon name="Check" size={16} colour={C} /><P style={{ flex: 1 }}>{t}</P></View>)}</Card> : null}

      {l.practice ? (
        <View style={card}>
          {pill('PRACTICE IT')}
          <Text style={{ fontSize: 18, fontWeight: '800', color: T.ink, marginTop: 8 }}>Three versions, easiest first</Text>
          <Text style={{ fontSize: 13, color: T.muted, marginTop: 2, lineHeight: 19 }}>3 sets each. Pick a weight that leaves 2 or 3 reps in you. When it feels easy, move to the next version.</Text>
          {l.practice.map((name, step) => {
            const lock = step > 0 && !pro
            return (
              <TouchableOpacity key={name} onPress={() => (lock ? upgrade('Every version of each lift') : start(`Practice: ${name}`, [item(name, step)], 2, markDone))} activeOpacity={0.85} accessibilityRole="button"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#F2F1EF', marginTop: step ? 0 : 10 }}>
                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: lock ? T.bg : step === 0 ? C : TINT, alignItems: 'center', justifyContent: 'center' }}>
                  {lock ? <Icon name="Lock" size={13} colour={T.muted} /> : <Text style={{ fontSize: 13, fontWeight: '800', color: step === 0 ? '#fff' : C }}>{step + 1}</Text>}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15.5, fontWeight: '800', color: lock ? T.muted : T.ink }}>{name}</Text>
                  <Text style={{ fontSize: 12.5, color: T.muted }}>{step === 0 ? 'Start here' : step === 1 ? 'Next step' : 'Once that is easy'} · 3 x {item(name, step).reps}</Text>
                </View>
                {step === 0 ? <View style={{ backgroundColor: '#E8F8F0', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}><Text style={{ fontSize: 10.5, fontWeight: '800', color: '#2ECC71' }}>FREE</Text></View> : lock ? null : <Icon name="Play" size={16} colour={C} />}
              </TouchableOpacity>
            )
          })}
        </View>
      ) : l.first ? (
        <View style={card}>
          {pill('YOUR FIRST WORKOUT')}
          <Text style={{ fontSize: 13, color: T.muted, marginTop: 8, lineHeight: 19 }}>One squat, one hinge, one push, one pull and a plank. The warm-up is at the top.</Text>
          {FIRST.map((it) => <Text key={it.name} style={{ fontSize: 14.5, fontWeight: '700', color: T.ink, marginTop: 8 }}>{it.name} <Text style={{ color: T.muted, fontWeight: '500' }}>· {it.sets} x {it.reps}</Text></Text>)}
          <BigButton text="Start the workout" onPress={() => start('Your first workout', FIRST, 3, markDone)} />
        </View>
      ) : l.warmup && WARMUP ? (
        <View style={card}>
          {pill('DO THE WARM-UP')}
          <Text style={{ fontSize: 13, color: T.muted, marginTop: 8, lineHeight: 19 }}>Training's full body warm-up, {WARMUP.moves.length} moves, about {WARMUP.minutes} minutes. Tap Start and it runs move by move.</Text>
          <BigButton text="Start the warm-up" onPress={() => nav.push(<RoutinePlayer title={WARMUP.name + ' warm-up'} moves={WARMUP.moves} onFinish={(n) => { if (n) markDone(); nav.pop() }} />)} />
        </View>
      ) : (
        <Card><H>Try this</H><P>{l.task}</P></Card>
      )}
      <TouchableOpacity onPress={() => { markDone(); nav.pop() }} activeOpacity={0.85} accessibilityRole="button"
        style={{ borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1.5, borderColor: C, backgroundColor: T.card, flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
        <Icon name="Check" size={17} colour={C} />
        <Text style={{ color: C, fontSize: 15, fontWeight: '800' }}>Mark as done</Text>
      </TouchableOpacity>
    </Screen>
  )
}

function Words() {
  return (
    <Screen>
      <Back title="The gym words" />
      <Card>{WORDS.map(([w, m], i) => <Row key={w} last={i === WORDS.length - 1} style={{ alignItems: 'flex-start' }}><Text style={{ width: 110, fontWeight: '800', color: T.ink }}>{w}</Text><P style={{ flex: 1 }}>{m}</P></Row>)}</Card>
    </Screen>
  )
}
