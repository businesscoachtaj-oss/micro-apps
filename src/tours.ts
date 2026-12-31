// src/tours.ts: the first-open tour for each of the 27 apps (shown by src/tour.tsx).
// ADDED (12 Dec 2026, Taj). Each step points at a real spot on that app's main screen (the names match the
// <Spot name="..."> marks: 'main', 'tabs', 'streak', 'action' and 'settings' are in every app that has them).
// Every line says something the app does today. A Plus feature says so.
import type { TourStep } from './tour'

const SETTINGS = (extra: string): TourStep => ({ title: 'Settings', text: `${extra} You can see this tour again from here too.`, spot: 'settings' })

const plan = (name: string, kit: string): TourStep[] => [
  { title: `Welcome to ${name}`, text: 'A quick look around. It takes about 20 seconds.' },
  { title: "Today's workout", text: `Your next session is always here. Tap Start workout and I'll take you through it set by set${kit}.`, spot: 'main' },
  { title: "What's in it", text: 'Every exercise in the session, with sets and reps. Once you have done one, it shows what you did last time. You can swap any exercise during a workout.', spot: 'next' },
  SETTINGS('Change your plan and set a workout reminder.'),
]

const challenge = (name: string, what: string): TourStep[] => [
  { title: `Welcome to ${name}`, text: 'A quick look around. It takes about 20 seconds.' },
  { title: "Today's day", text: `${what} Tap Start and I'll count you through it.`, spot: 'main' },
  { title: 'Pick your level', text: 'Easier is free and a good place to start. Standard and Harder are on Plus.', spot: 'tabs' },
  { title: 'Your 30 days', text: 'Each day fills in as you finish it. Rest days are marked. Tap a day you have done to see your sets.', spot: 'days' },
  SETTINGS('Set a reminder, turn the voice coach on or off and start again from day 1.'),
]

export const TOURS: Record<string, TourStep[]> = {
  water: [
    { title: 'Welcome to Water', text: 'A quick look around. It takes about 20 seconds.' },
    { title: 'Log a drink', text: 'Tap 250, 500 or 750 ml to add it, or type your own amount. The bar fills towards your target.', spot: 'main' },
    { title: 'Your target', text: 'Tap the pencil to change your daily target any time.', spot: 'action' },
    { title: 'Your streak', text: 'Log water each day to build a streak. Tap the card to see your badges.', spot: 'streak' },
    SETTINGS('Change your target and turn on drink reminders through the day.'),
  ],
  steps: [
    { title: 'Welcome to Steps', text: 'A quick look around. It takes about 20 seconds.' },
    { title: "Today's steps", text: 'The ring fills as you walk and tells you how far you have to go. Your steps come from your phone, so there is nothing to type.', spot: 'main' },
    { title: 'Your streak', text: 'Hit your goal each day to build a streak. Tap the card to see your badges.', spot: 'streak' },
    SETTINGS('Change your daily step goal and see where your steps come from.'),
  ],
  habits: [
    { title: 'Welcome to Habits', text: 'A quick look around. It takes about 20 seconds.' },
    { title: 'Pick a few to start', text: 'Tap a habit or a supplement to add it, or write your own. Two or three small ones is plenty. Up to 5 are free.', spot: 'main' },
    { title: 'Tick them off', text: 'Each day, tap the circle beside a habit when it is done. Tap its name to change it. Streaks build from your second day.' },
    SETTINGS('Turn the 7:30pm streak reminder on or off.'),
  ],
  protein: [
    { title: 'Welcome to Protein', text: 'A quick look around. It takes about 20 seconds.' },
    { title: 'Your protein today', text: 'What you have eaten, how much is left to hit your goal, and your calories underneath.', spot: 'main' },
    { title: 'Add food', text: 'Tap the plus on a meal, then search for a food or use the barcode on the packet. Pick how much you had and the protein is worked out for you.', spot: 'meal-breakfast' },
    { title: 'Same as yesterday?', text: "Copy Yesterday brings across everything you logged the day before, in one tap.", spot: 'action' },
    { title: 'Your streak', text: 'Log each day to build a streak. Tap the card to see your badges.', spot: 'streak' },
    SETTINGS('Change your protein goal, or work it out from your body weight.'),
  ],
  body: [
    { title: 'Welcome to My Progress', text: 'A quick look around. It takes about 20 seconds.' },
    { title: 'Three ways to track', text: 'Photos, Measures and Weight. Tap one to switch. Add a little each week and the change shows up over time.', spot: 'tabs' },
    { title: 'Weight', text: 'Log your weight and I show your 7 day trend, so one heavy day does not throw you. Add your height for your BMI.' },
    SETTINGS('Your account, your plan and help are in here.'),
  ],
  log: [
    { title: 'Welcome to Workout Log', text: 'A quick look around. It takes about 20 seconds.' },
    { title: 'Log a workout', text: 'Tap here, add your exercises and tick off each set. There is a rest timer and a how to for every exercise.', spot: 'main' },
    { title: 'Rep max calculator', text: 'Put in a weight and the reps you got. It gives your one rep max and the weight for any rep target.', spot: 'repmax' },
    { title: 'Your history', text: 'Every workout you log is kept here, with a filter by exercise. Personal bests and strength charts are on Plus.' },
    SETTINGS('Your account, your plan and help are in here.'),
  ],
  learn: [
    { title: 'Welcome to Learn to Lift', text: 'A quick look around. It takes about 20 seconds.' },
    { title: 'Your next lesson', text: 'Short lessons, one at a time. Each lift lesson ends with a practice session so you try it straight away.', spot: 'main' },
    { title: 'Your first 4 weeks', text: 'When you are ready, this is a simple plan of three sessions a week built from the lessons.', spot: 'weeks' },
    SETTINGS('Set a workout reminder and turn the voice coach on or off.'),
  ],
  stretch: [
    { title: 'Welcome to Stretch', text: 'A quick look around. It takes about 20 seconds.' },
    { title: 'Three kinds of routine', text: 'Warm-ups before training, Mobility for after or on a day off, and Correctives for the tight spots. All free.', spot: 'tabs' },
    { title: 'Pick one and press play', text: "Tap any routine in the list and I'll take you through it move by move, with a timer and a voice coach." },
    { title: 'Your streak', text: 'Do one a day to build a streak. Tap the card to see your badges.', spot: 'streak' },
    SETTINGS('Set a reminder and turn the voice coach on or off.'),
  ],
  sleep: [
    { title: 'Welcome to Sleep Sounds', text: 'A quick look around. It takes about 20 seconds.' },
    { title: 'One tap to play', text: 'This plays your last mix. It fades out on its own so it does not wake you.', spot: 'main' },
    { title: 'Tap a scene', text: 'Each scene is a ready made mix. Further down you can make your own from any of the sounds.', spot: 'scenes' },
    SETTINGS('Your account and help are in here.'),
  ],
  meals: [
    { title: 'Welcome to Protein Meals', text: 'A quick look around. It takes about 20 seconds.' },
    { title: 'Find a meal', text: 'Search by meal or ingredient, or pick a category underneath. All 200 recipes are free to cook.', spot: 'search' },
    { title: 'Plan your week', text: 'A weekly meal plan, the shopping list for it and your favourites are on Plus.', spot: 'links' },
    { title: 'Open a recipe', text: 'Tap any meal for the ingredients, the method and the protein in each serve.' },
    SETTINGS('Your account, your plan and help are in here.'),
  ],
  seven: [
    { title: 'Welcome to 7 Minute', text: 'A quick look around. It takes about 20 seconds.' },
    { title: 'Start a workout', text: '12 moves, 30 seconds each with 10 seconds rest. You need a chair and a wall. Tap Start workout.', spot: 'main' },
    { title: 'Pick a version', text: 'Full body and No jumping are free. Abs, Legs and Upper body are on Plus. The moves for the one you pick are listed underneath.' },
    { title: 'Your streak', text: 'Do one a day to build a streak. Tap the card to see your badges.', spot: 'streak' },
    SETTINGS('Set a reminder and turn the voice coach on or off.'),
  ],
  timer: [
    { title: 'Welcome to Gym Timer', text: 'A quick look around. It takes about 20 seconds.' },
    { title: 'Five timers', text: 'Intervals for work and rest, AMRAP to count your rounds, a stopwatch with laps, and Rest for between sets. The plunge and sauna timer is on Plus.', spot: 'tabs' },
    { title: 'Ready to go', text: 'The timer you picked sits here, with every round shown in the ring. Tap Start. Other ready made workouts are underneath.', spot: 'main' },
    { title: 'Finish sound', text: 'Tap here to choose the sound you hear when a timer finishes.', spot: 'sound' },
    SETTINGS('Turn the 3, 2, 1 beeps and the buzz on or off.'),
  ],
  fasting: [
    { title: 'Welcome to Fasting', text: 'A quick look around. It takes about 20 seconds.' },
    { title: 'Start your fast', text: 'Tap Start fast when you finish eating. The ring counts up to your goal. If you forgot to start, set it to an hour or more ago.', spot: 'main' },
    { title: 'Your fasting window', text: 'Pick how long you fast each day. 18:6, 20:4 and your own window are on Plus.', spot: 'window' },
    { title: 'Your streak', text: 'Reach your goal each day to build a streak. Tap the card to see your badges.', spot: 'streak' },
    SETTINGS('A reminder tells you when your fast reaches its goal.'),
  ],
  walking: [
    { title: 'Welcome to Walking Plan', text: 'A quick look around. It takes about 20 seconds.' },
    { title: "Today's walk", text: "Your next walk is here, with the fast and easy parts shown as bars. Tap Start walk and I'll time each part.", spot: 'main' },
    { title: 'Three plans', text: 'The walking plan is free. Power walking and walk to jog are on Plus.', spot: 'tabs' },
    { title: 'Your 12 weeks', text: 'Three walks a week for 12 weeks. Each week fills in as you finish it.', spot: 'weeks' },
    SETTINGS('Set a walk reminder and turn the voice coach on or off.'),
  ],

  ppl: plan('Push Pull Legs', ', with a rest timer and a how to for every exercise'),
  upperlower: plan('Upper Lower', ', with a rest timer and a how to for every exercise'),
  fullbody: plan('Full Body', ', with a rest timer and a how to for every exercise'),
  strength: plan('Strength', ', with a rest timer and a how to for every exercise'),
  dumbbell: plan('Dumbbell Workout', ', with a rest timer and a how to for every exercise'),
  glutes: plan('Glutes', ', with a rest timer and a how to for every exercise'),
  homeworkout: plan('Home Workout', '. No equipment needed'),

  pushups: challenge('30 Day Push-ups', "Today's sets and reps are here."),
  squats: challenge('30 Day Squats', "Today's sets and reps are here."),
  abs: challenge('30 Day Abs', "Today's moves are here."),
  plank: challenge('30 Day Plank', "Today's holds are here."),
  arms: challenge('30 Day Arms', "Today's moves are here."),
  splits: challenge('30 Day Splits', "Today's stretches are here."),
}
