// src/welcome.ts: what each app's first screen says, laid out like Training's welcome (livewell
// app/training/welcome.tsx): a line under the name, then four points, each an icon, a title and one line.
// ADDED (6 Dec 2026, Taj): the first welcome was Tali and one sentence, which looked lazy next to the main
// apps. Every point here is something the app does today; a Plus feature says so.
import type * as I from './icons'

type Point = [keyof typeof I, string, string]
export type Welcome = { tag: string; points: Point[] }

const PLAN_POINTS = (weeks: string): Point[] => [
  ['ClipboardList', 'The whole plan, free', `${weeks} of sessions that build week to week.`],
  ['CirclePlay', 'How to for every exercise', 'Form cues, your history and a rest timer on every one.'],
  ['Repeat', 'Warm-ups and swaps', 'Warm up properly, and swap any exercise for one your gym has.'],
  ['Trophy', 'New bests, celebrated', 'Tali cheers every finished workout and every PR.'],
]

export const WELCOME: Record<string, Welcome> = {
  water: {
    tag: 'Drink enough water, one tap at a time.',
    points: [
      ['Droplet', 'One tap logging', 'A glass, a bottle or any amount you like.'],
      ['Target', 'Your own daily target', 'Pick a goal that suits your day and watch it fill.'],
      ['Bell', 'Drink reminders', 'Gentle nudges through the day, only if you want them.'],
      ['Flame', 'A water streak', 'Keep it going, with your last 7 days at a glance.'],
    ],
  },
  habits: {
    tag: 'Build the habits that stick, one tick a day.',
    points: [
      ['CircleCheck', 'Tick it off', 'Each habit done in one tap, every day.'],
      ['Flame', 'Streaks that keep you honest', 'How many days in a row, and your last 7 at a glance.'],
      ['Pill', 'Supplements too', 'The dose and the time you take each one.'],
      ['Calendar', 'Your full history', 'Every day you ticked, kept for good.'],
    ],
  },
  steps: {
    tag: 'Your steps, your goal, every day.',
    points: [
      ['Footprints', 'Straight from your phone', 'Your steps come in by themselves, no extra gadget.'],
      ['Target', 'Your own daily goal', 'Pick the number that suits you and watch the ring fill.'],
      ['Flame', 'A steps streak', 'Hit your goal and keep the run going.'],
      ['ChartColumn', 'Your week at a glance', 'Every day of this week side by side.'],
    ],
  },
  protein: {
    tag: 'Hit your protein, every single day.',
    points: [
      ['Search', 'Australian foods', 'Search the foods you buy here and see the protein in each.'],
      ['Target', 'A goal that fits you', 'Worked out from your weight, and yours to change.'],
      ['Copy', 'Copy yesterday', 'Same breakfast again? Log it in one tap.'],
      ['Flame', 'A logging streak', 'Log each day and keep it going.'],
    ],
  },
  body: {
    tag: 'See your progress, not just the scales.',
    points: [
      ['Scale', 'Weight with full history', 'Log it in the morning and see where it is heading.'],
      ['Ruler', 'Body measurements', 'Waist, chest, arms and more, so you see the change.'],
      ['Camera', 'Progress photos', 'Front, side and back, ready to look back on.'],
      ['Info', 'Your BMI', 'Worked out from your height and weight.'],
    ],
  },
  ppl: { tag: 'Push, pull and legs, laid out week by week.', points: PLAN_POINTS('8 to 10 weeks') },
  upperlower: { tag: 'Upper days and lower days, planned for you.', points: PLAN_POINTS('8 to 10 weeks') },
  fullbody: { tag: 'Whole body sessions that fit a busy week.', points: PLAN_POINTS('8 to 10 weeks') },
  strength: { tag: 'Get stronger on the squat, bench and deadlift.', points: PLAN_POINTS('8 to 12 weeks') },
  log: {
    tag: 'Log every set, and see every PR.',
    points: [
      ['ClipboardList', 'Unlimited logging', 'Every set, rep and weight, as fast as you can type.'],
      ['Target', 'Rep max calculator', 'Your one rep max, and the weight for any rep target.'],
      ['CirclePlay', 'How to for every exercise', 'Form cues, your history and a rest timer on every one.'],
      ['Trophy', 'Tali celebrates', 'Every finished workout and every new best.'],
    ],
  },
  timer: {
    tag: 'The interval and rest timer made for the gym.',
    points: [
      ['Timer', 'Readable across the room', 'Huge numbers, and a colour for every phase.'],
      ['Zap', 'Tabata, EMOM, HIIT and more', 'Ready to go in one tap.'],
      ['Volume2', 'Beeps and buzz', 'Three, two, one, go. Your music keeps playing.'],
      ['Flame', 'A training streak', 'Every finished workout counts towards it.'],
    ],
  },
  learn: {
    tag: 'Your first month in the gym, made simple.',
    points: [
      ['BookOpen', '12 short lessons', 'The squat, hinge, push and pull, the gym words and gym manners.'],
      ['Dumbbell', 'Practise as you learn', 'A short gym session for each big lift.'],
      ['Calendar', 'Your first 4 weeks', 'Three sessions a week, laid out for you.'],
      ['PersonStanding', 'See it move', 'A 3D demo of each lift before you try it.'],
    ],
  },
  stretch: {
    tag: 'Warm up, cool down and move better.',
    points: [
      ['Activity', 'Warm-ups that work', 'Full body, lower or upper, done before your first set.'],
      ['PersonStanding', 'Mobility and correctives', 'Routines for after you train and for days off.'],
      ['Volume2', 'A voice coach', 'Calls each stretch and counts you down.'],
      ['Flame', 'A stretch streak', 'A few minutes a day adds up.'],
    ],
  },
  sleep: {
    tag: 'Fall asleep to rain, fire and calm noise.',
    points: [
      ['CloudRain', 'One tap scenes', 'Rain on a tin roof, a campfire by the sea, a night in the bush.'],
      ['SlidersHorizontal', 'Mix your own', 'Layer the sounds you like and save the mix.'],
      ['Moon', 'A slow fade', 'It gets quieter and stops, so it does not wake you.'],
      ['Clock', 'As long as you need', 'Fifteen minutes or all night.'],
    ],
  },
  meals: {
    tag: '200 high protein meals, every one free to cook.',
    points: [
      ['ChefHat', '200 recipes', 'Breakfasts, lunches, dinners and snacks, macros worked out.'],
      ['Search', 'Search by ingredient', 'Got chicken and rice? Find what to make.'],
      ['Flame', 'Lighter versions', 'About 500 calories a serve, same great meals.'],
      ['ShoppingCart', 'Meal plan and shopping list', 'A week of meals and the list to buy them, with Plus.'],
    ],
  },
}
