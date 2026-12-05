// Learn to Lift. 12 short lessons for people new to the gym, with Totality's 3D exercise demos.
// All free (Taj, 5 Dec 2026): every lesson, every demo and the gym words. The button to Training is the upsell.
import React from 'react'
import { Text, TouchableOpacity, View } from 'react-native'
import { useExerciseMedia } from '../account'
import { useStore } from '../store'
import { Demo } from '../engine/workout'
import { Back, BigLink, Button, C, Card, H, Header, Icon, ON, P, Row, Screen, Settings, T, lift, tint, useNav } from './shared'

type Lesson = { title: string; mins: number; demos?: string[]; body: string[]; tips?: string[]; task: string }
const LESSONS: Lesson[] = [
  { title: 'Your first session', mins: 4, body: [
    'A good first session is short. Warm up for 5 to 10 minutes, do 4 or 5 exercises, and finish in under an hour.',
    'Pick weights that feel easy. The first few weeks are for learning the moves, not for testing yourself.',
    'Bring water and a towel, and write down what you did so next time you know where to start.'],
    tips: ['Two or three sessions a week is plenty to start', 'Leave feeling like you could have done more'],
    task: 'Plan your first session: one squat, one push, one pull, one hinge and one core exercise.' },
  { title: 'How to warm up', mins: 4, demos: ['Bodyweight Squat'], body: [
    'Start with 3 to 5 minutes of easy cardio on a bike or rower to warm your body up.',
    'Then move the joints you are about to use: hips and ankles before legs, shoulders and upper back before pushing and pulling.',
    'Finish with lighter sets of your first exercise, building up to your working weight.'],
    tips: ['An empty bar or light dumbbells for the first warm-up set', 'About 10 minutes in total'],
    task: 'Do 5 minutes on the bike, then 2 light sets of your first exercise before your next workout.' },
  { title: 'The squat', mins: 5, demos: ['Goblet Squat', 'Back Squat'], body: [
    'Start with the goblet squat: hold a dumbbell against your chest. It teaches you to stay upright.',
    'Feet a little wider than your hips, toes turned out slightly. Sit down between your heels and keep your chest up.',
    'Push the floor away through your whole foot to stand. Go as low as you can while your back stays straight.'],
    tips: ['Knees follow the direction of your toes', 'Breathe in at the top, hold it on the way down'],
    task: '3 sets of 8 goblet squats with a weight that leaves 3 reps in you.' },
  { title: 'The hip hinge', mins: 5, demos: ['Romanian Deadlift', 'Dumbbell RDL'], body: [
    'The hinge works your hamstrings and glutes and teaches you to pick things up safely.',
    'Soft knees, then push your hips back like you are closing a car door with your bum. The weight slides down your thighs.',
    'Stop when you feel a stretch in your hamstrings, then drive your hips forward to stand tall.'],
    tips: ['Your back stays flat the whole way', 'Keep the weight close to your legs'],
    task: '3 sets of 10 dumbbell Romanian deadlifts.' },
  { title: 'Pushing', mins: 4, demos: ['Dumbbell Bench Press', 'Push-Up'], body: [
    'Pushing works your chest, shoulders and triceps. Start with dumbbell presses or push-ups.',
    'Shoulder blades squeezed together and down, feet planted. Lower with control and press up without bouncing.'],
    tips: ['Elbows a little in from your sides, not flared out', 'Push-ups on a bench are easier, on the floor harder'],
    task: '3 sets of dumbbell bench press or push-ups, 8 to 12 reps.' },
  { title: 'Pulling', mins: 4, demos: ['Lat Pulldown', 'Seated Cable Row'], body: [
    'Pulling works your back and biceps and balances out all the pushing.',
    'Lead with your elbows, not your hands. Squeeze your shoulder blades back at the end of every rep.'],
    tips: ['No leaning way back to move the weight', 'Slow on the way back'],
    task: '3 sets of lat pulldowns and 3 sets of seated rows, 10 to 12 reps.' },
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

export default function Learn() {
  const nav = useNav()
  const [done] = useStore<number[]>('done', [])
  const next = LESSONS.findIndex((_, i) => !done.includes(i))
  const open = (i: number) => nav.push(<LessonScreen i={i} />)
  return (
    <Screen>
      <Header title="Learn to Lift" sub={`${done.length} of ${LESSONS.length} lessons done`} onSettings={() => nav.push(<Settings />)} />
      {/* Training's today card (Pill, title, minutes and the start button) */}
      {next >= 0 ? (
        <View style={{ backgroundColor: T.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: 'rgba(39,38,38,0.04)', ...lift.card }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ backgroundColor: tint(C, 0.12), borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ fontSize: 11, fontWeight: '800', color: C, letterSpacing: 0.4 }}>LESSON {next + 1} OF {LESSONS.length}</Text>
            </View>
            <Text style={{ fontSize: 12.5, color: T.muted, fontWeight: '600' }}>About {LESSONS[next].mins} min</Text>
          </View>
          <Text style={{ fontSize: 24, fontWeight: '800', color: T.ink, marginTop: 10 }}>{LESSONS[next].title}</Text>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: tint(C, 0.15), marginTop: 12 }}>
            <View style={{ width: `${(done.length / LESSONS.length) * 100}%`, height: 6, borderRadius: 3, backgroundColor: C }} />
          </View>
          <TouchableOpacity onPress={() => open(next)} activeOpacity={0.85} accessibilityRole="button"
            style={{ marginTop: 14, backgroundColor: C, borderRadius: 12, paddingVertical: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, ...lift.button(C) }}>
            <Icon name="Play" size={18} colour={ON} />
            <Text style={{ color: ON, fontSize: 16, fontWeight: '800' }}>{done.length ? 'Next lesson' : 'Start the first lesson'}</Text>
          </TouchableOpacity>
        </View>
      ) : <Card><H>Every lesson done</H><P>Nice work. Totality Training puts it all into a plan for you.</P></Card>}
      <Card pad={6}>
        {LESSONS.map((l, i) => {
          const isDone = done.includes(i)
          return (
            <Row key={l.title} last={i === LESSONS.length - 1} onPress={() => open(i)} style={{ paddingHorizontal: 10 }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: isDone ? C : i === next ? '#fff' : T.bg, borderWidth: i === next && !isDone ? 2 : 0, borderColor: C, alignItems: 'center', justifyContent: 'center' }}>
                {isDone ? <Icon name="Check" size={14} colour={ON} /> : <Text style={{ color: i === next ? C : T.ink, fontWeight: '800', fontSize: 12 }}>{i + 1}</Text>}
              </View>
              <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: T.ink }}>{l.title}</Text>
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
      <BigLink />
    </Screen>
  )
}

function LessonScreen({ i }: { i: number }) {
  const nav = useNav()
  const l = LESSONS[i]
  const media = useExerciseMedia(l.demos ?? [])
  const [, setDone] = useStore<number[]>('done', [])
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
      <Card><H>Try this</H><P>{l.task}</P></Card>
      <Button title="Mark as done" icon="Check" onPress={() => { setDone((d) => (d.includes(i) ? d : [...d, i])); nav.pop() }} />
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
