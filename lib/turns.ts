import type { Message } from './types.ts';

/** A mere sign of listening ("Mmm.", "Uh-huh."), said while the other one speaks. */
const listening = /^(?:(?:m+|h+m+|mm+-?h+m+|uh-?huh)[\s.,!…]*)+$/i;

/** Consecutive fragments from one speaker form a single turn, even if the other one hummed in the middle. */
export function mergeTurns(messages: Message[]): Message[] {
  const merged: Message[] = [];
  for (const { role, text } of messages) {
    if (role === 'assistant' && listening.test(text.trim())) continue;
    // The transcript sometimes misplaces spaces: "Hi Lucas.Nice to meet you", "two years ago .I stayed".
    const clean = text.replace(/ +(?=[.,!?])/g, '').replace(/([a-z][.!?])(?=[A-Z])/g, '$1 ');
    const last = merged.at(-1);
    if (last?.role === role) last.text += ` ${clean}`;
    else merged.push({ role, text: clean });
  }
  return merged;
}
