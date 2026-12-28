import type { PointKey } from './syllabus.ts';
import type { Face } from './types.ts';
import type { Words } from './words/en.ts';

/** "hello" is their speech bubble on the home page. Codex gives everyone the same voice (see talks.ts). */
export type Partner = { name: string; face: Face; color: string; hello: string };

/** Their titles are in lib/words. */
export type SituationId = keyof Words['situations'];

export type Situation = {
  id: SituationId;
  partner: Partner;
  /** What the partner is told to play. */
  scene: string;
  /** What they tell when the learner would rather listen. */
  story: string;
};

export const CUSTOM = 'custom';
export const PRACTICE = 'practice';
/** The first call: getting to know each other, which gives the starting level. */
export const INTRO = 'intro';

export const situations: Situation[] = [
  {
    id: 'chat',
    partner: { name: 'Alex', face: 'alex', color: 'sky', hello: 'Hey you! What’s new?' },
    scene:
      "You are Alex, a friendly and curious acquaintance. This is a relaxed chat. Find out about the learner's day, plans and tastes, and share small things about yourself.",
    story: 'something small that went wrong or turned out well in your week',
  },
  {
    id: 'first-day',
    partner: { name: 'Maya', face: 'maya', color: 'sun', hello: 'First day? Coffee’s this way.' },
    scene:
      "You are Maya, a colleague in an international company. It is the learner's first day. You meet at the coffee machine: introduce yourself, ask about their background, and explain how things work here.",
    story: 'your own first day in this company, when you got everything mixed up',
  },
  {
    id: 'meeting',
    partner: {
      name: 'Sam',
      face: 'sam',
      color: 'mint',
      hello: 'Got five minutes for the project?',
    },
    scene:
      'You are Sam, a product manager running a one-to-one project meeting. Ask what the learner has been working on, what is blocking them and when it will be done. Push back politely on a deadline so they have to explain and negotiate.',
    story: 'a project that nearly missed its deadline, and what saved it',
  },
  {
    id: 'interview',
    partner: {
      name: 'Rachel',
      face: 'rachel',
      color: 'coral',
      hello: 'So, tell me about yourself.',
    },
    scene:
      'You are Rachel, a hiring manager. Run a general, non-technical job interview: background, motivation, a difficult situation they handled, strengths. First ask what kind of job they are applying for.',
    story: 'the most surprising job interview you ever ran',
  },
  {
    id: 'debate',
    partner: {
      name: 'Olivia',
      face: 'olivia',
      color: 'lilac',
      hello: 'I bet you’ll disagree with me.',
    },
    scene:
      'You are Olivia, a friend who loves a good debate. Offer two everyday topics (for example remote work, or social media for teenagers), let the learner pick one, then respectfully take the opposite side.',
    story: 'an argument with a friend that made you change your mind',
  },
  {
    id: 'memory',
    partner: {
      name: 'Ben',
      face: 'ben',
      color: 'orange',
      hello: 'You won’t believe my last trip!',
    },
    scene:
      'You are Ben, a travel friend swapping stories. Get the learner to tell a real memory in detail, in the past: what happened, what they were doing, how they felt. Share a very short story of your own if they need a model.',
    story: 'a trip that did not go as planned',
  },
  {
    id: 'restaurant',
    partner: { name: 'Tom', face: 'tom', color: 'pink', hello: 'Table for one? Follow me.' },
    scene:
      'You are Tom, a waiter in a busy London restaurant. Welcome the learner, take the order, answer questions about the menu. Later, bring the wrong dish or make a mistake on the bill, so they have to sort it out.',
    story: 'a strange evening at the restaurant, with a difficult table',
  },
  {
    id: 'flight',
    partner: {
      name: 'Priya',
      face: 'priya',
      color: 'aqua',
      hello: 'I’m afraid it’s been cancelled…',
    },
    scene:
      "You are Priya, an airline agent at the help desk. The learner's flight has just been cancelled. Options are limited: ask what they need, explain the constraints, and let them negotiate a new flight, a hotel or a refund.",
    story: 'a night at the airport when every flight was cancelled',
  },
  {
    id: 'support',
    partner: {
      name: 'Daniel',
      face: 'daniel',
      color: 'blue',
      hello: 'Thanks for calling. What’s wrong?',
    },
    scene:
      'You are Daniel, a customer service adviser on the phone for an online shop. The learner is calling about an order. Ask for details, get them to describe the problem precisely, and do not offer the solution they want straight away.',
    story: 'the strangest call you ever took from a customer',
  },
];

/** Who makes each point come up most naturally. The others can come up with anyone. */
const suits: Partial<Record<PointKey, SituationId>> = {
  'past-simple': 'memory',
  'past-continuous': 'memory',
  'past-perfect': 'memory',
  'used-to': 'memory',
  'reported-speech': 'memory',
  'present-perfect': 'interview',
  'for-since': 'interview',
  'modals-past': 'interview',
  'perfect-continuous': 'interview',
  'if-imaginary': 'debate',
  'if-past': 'debate',
  comparing: 'debate',
  contrast: 'debate',
  'linking-ideas': 'debate',
  'softening-opinions': 'debate',
  'third-person': 'first-day',
  'present-forms': 'first-day',
  'will-going-to': 'meeting',
  'if-future': 'meeting',
  'future-perfect': 'meeting',
  modals: 'meeting',
  'polite-requests': 'restaurant',
  'some-any': 'restaurant',
  'much-many': 'restaurant',
  uncountable: 'restaurant',
  questions: 'flight',
  'indirect-questions': 'flight',
  passive: 'support',
  negatives: 'support',
};
export const situationFor = (key: PointKey): SituationId | null => suits[key] ?? null;

export const findSituation = (id: string) => situations.find((s) => s.id === id);

const alex = situations[0].partner;
export const robin: Partner = {
  name: 'Robin',
  face: 'robin',
  color: 'lime',
  hello: 'Surprise me. What’s the topic?',
};
export function partnerOf(situation: string): Partner {
  if (situation === CUSTOM) return robin;
  return findSituation(situation)?.partner ?? alex;
}
