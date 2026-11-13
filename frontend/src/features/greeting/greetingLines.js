/*
 * Schedule-page greetings.
 *
 * Each line: { id, greeting, greetingAnon, subtitle }
 *   greeting      Headline with a {name} placeholder (the student's first name).
 *   greetingAnon  Same idea without a name. Used until auth gives us a first name.
 *   subtitle      Second line. Only the live contexts (classSoon) use {course} / {minutes}.
 *
 * Tone rules (keep these when adding lines):
 *   - Playful, never mean. No jokes about grades, failing, money or stress.
 *   - One joke per pair at most; keep the other half useful or warm.
 *   - Headline at most 30 characters, not counting the name. Unit tests enforce this.
 *   - No emoji.
 *   - ids are stable: they're stored in the browser to avoid repeats, so don't reuse an old id
 *     for a different line.
 *
 * Where things live:
 *   greetingLines.js    The lines (this file). CONTEXT_LINES are tied to a situation; POOL_LINES are the
 *                       general rotation used when no situation applies.
 *   pickGreeting.js     Which situation applies (detectContexts) and which line wins (pickGreeting,
 *                       pickLiveGreeting), plus {placeholder} filling and getFirstName.
 *   greetingSession.js  Keeps one greeting per browser session and skips the last one shown.
 *   hooks/useGreeting   Wires it together for the Schedule page; exports resetGreeting().
 *
 * When the greeting changes: once per browser session (a new tab session gets a new pick; reloads keep
 * it), and whenever resetGreeting() runs. The login flow must call resetGreeting() after a successful
 * sign-in (e.g. after signInWithPassword resolves) and on sign-out. Do NOT call it from Supabase's
 * SIGNED_IN event: that also fires on session recovery and tab refocus, which would re-roll the
 * greeting mid-session. "Class starting soon" and "conflict" lines override the pinned one while true.
 */

export const CONTEXT_LINES = {
  classSoon: [
    { id: 'soon-1', greeting: 'Heads up, {name}', greetingAnon: 'Heads up', subtitle: '{course} starts in {minutes}.' },
    { id: 'soon-2', greeting: "Clock's ticking, {name}", greetingAnon: "Clock's ticking", subtitle: '{course} in {minutes}. Go, go, go.' },
  ],
  conflict: [
    { id: 'conflict-1', greeting: 'Uh oh, {name}', greetingAnon: 'Uh oh', subtitle: "Two classes want the same slot. Let's sort it out." },
    { id: 'conflict-2', greeting: 'Small hiccup, {name}', greetingAnon: 'Small hiccup', subtitle: "You can't be in two places at once. Yet." },
  ],
  firstLogin: [
    { id: 'first-1', greeting: 'Welcome aboard, {name}', greetingAnon: 'Welcome aboard', subtitle: "Let's build a semester you'll actually like." },
  ],
  emptySemester: [
    { id: 'empty-1', greeting: 'Blank slate, {name}', greetingAnon: 'Blank slate', subtitle: "Add your first class and we'll handle the rest." },
    { id: 'empty-2', greeting: 'Fresh start, {name}', greetingAnon: 'Fresh start', subtitle: 'An empty calendar is just potential, sitting there.' },
  ],
  lateNight: [
    { id: 'night-1', greeting: 'Still up, {name}?', greetingAnon: 'Still up?', subtitle: 'Your schedule will still be here after you sleep.' },
    { id: 'night-2', greeting: 'Night owl mode, {name}', greetingAnon: 'Night owl mode', subtitle: 'Plan now, nap later.' },
  ],
  earlyMorning: [
    { id: 'morning-1', greeting: "You're up early, {name}", greetingAnon: "You're up early", subtitle: "The coffee hasn't even kicked in yet." },
    { id: 'morning-2', greeting: 'Rise and plan, {name}', greetingAnon: 'Rise and plan', subtitle: 'Early birds get the good time slots.' },
  ],
  noClassesToday: [
    { id: 'free-1', greeting: 'Free day, {name}', greetingAnon: 'Free day', subtitle: "Nothing on the calendar. Use it well (or don't)." },
  ],
  monday: [
    { id: 'monday-1', greeting: 'New week, {name}', greetingAnon: 'New week', subtitle: 'Fresh calendar, zero excuses.' },
  ],
  friday: [
    { id: 'friday-1', greeting: 'Almost there, {name}', greetingAnon: 'Almost there', subtitle: 'One more push, then the weekend.' },
  ],
}

export const POOL_LINES = [
  { id: 'pool-legend', greeting: 'Hey {name}, future legend', greetingAnon: 'Hey, future legend', subtitle: "Your degree won't plan itself. Probably." },
  { id: 'pool-back', greeting: "Look who's back, {name}", greetingAnon: "Look who's back", subtitle: 'Your schedule missed you. Weirdly.' },
  { id: 'pool-ready', greeting: 'Ready when you are, {name}', greetingAnon: 'Ready when you are', subtitle: 'Let\'s turn "someday" into a semester plan.' },
  { id: 'pool-ohhey', greeting: 'Oh hey, {name}', greetingAnon: 'Oh hey there', subtitle: 'Your future self will thank you for this.' },
  { id: 'pool-chat', greeting: '{name} has entered the chat', greetingAnon: 'Look who just walked in', subtitle: 'Classes, credits and big plans incoming.' },
  { id: 'pool-brain', greeting: 'Big brain energy, {name}', greetingAnon: 'Big brain energy', subtitle: "Let's put it on a calendar." },
  { id: 'pool-twist', greeting: "Plot twist, {name}: you're organized", greetingAnon: "Plot twist: you're organized", subtitle: 'Plan your semester, track your courses, stay smug.' },
  { id: 'pool-atit', greeting: 'Back at it, {name}', greetingAnon: 'Back at it', subtitle: 'Another step closer to that diploma.' },
  { id: 'pool-wizard', greeting: 'Hi {name}, schedule wizard', greetingAnon: 'Hi there, schedule wizard', subtitle: 'Fewer 8 AMs is the goal.' },
  { id: 'pool-welcome', greeting: 'Welcome back, {name}', greetingAnon: 'Welcome back', subtitle: "Credits don't count themselves. Well, here they do." },
  { id: 'pool-captain', greeting: 'Captain {name}, reporting in', greetingAnon: 'Captain on deck', subtitle: 'Your semester awaits your orders.' },
  { id: 'pool-main', greeting: 'Main character energy, {name}', greetingAnon: 'Main character energy', subtitle: 'Every great story needs a solid schedule.' },
  { id: 'pool-snack', greeting: 'Hey {name}, grab a snack', greetingAnon: 'Grab a snack', subtitle: 'This is the fun kind of planning. Promise.' },
  { id: 'pool-vibes', greeting: 'Good vibes only, {name}', greetingAnon: 'Good vibes only', subtitle: 'And zero overlapping classes.' },
  { id: 'pool-boss', greeting: 'Boss move, {name}', greetingAnon: 'Boss move', subtitle: 'Planning ahead is basically a superpower.' },
  { id: 'pool-hq', greeting: 'Welcome to HQ, {name}', greetingAnon: 'Welcome to HQ', subtitle: 'Mission: graduate. Status: in progress.' },
  { id: 'pool-ontrack', greeting: 'On track, {name}', greetingAnon: 'On track', subtitle: 'Little plans, big diploma.' },
  { id: 'pool-scholar', greeting: 'Hey there, {name}', greetingAnon: 'Hey there, scholar', subtitle: "Let's make this semester a good one." },
  { id: 'pool-again', greeting: "Oh, it's you again, {name}", greetingAnon: "Oh, it's you again", subtitle: 'The best kind of regular.' },
  { id: 'pool-level', greeting: 'Level up, {name}', greetingAnon: 'Level up', subtitle: 'Every class is XP toward the big one.' },
]
