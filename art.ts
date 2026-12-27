import type { Card } from "./types";
export const glyph = (paths: string) =>
  '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">' +
  paths +
  "</svg>";
export const icons = {
  sound: glyph(
    '<path d="M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14"/>',
  ),
  mute: glyph('<path d="M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6"/>'),
  history: glyph('<path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l3 2"/>'),
  settings: glyph(
    '<path d="M10 2h4l1 3 2 1 3-.3 2 3.5-2 2v2l2 2-2 3.5-3-.5-2 1-1 3h-4l-1-3-2-1-3 .5-2-3.5 2-2v-2l-2-2 2-3.5 3 .3 2-1z"/><circle cx="12" cy="12" r="3.3"/>',
  ),
  users: glyph(
    '<circle cx="9" cy="8" r="4"/><path d="M2 20q0-6 7-6t7 6M16 4q6 4 0 8m2 3q4 1 4 5"/>',
  ),
};
const suits = { clubs: "♣", hearts: "♥", diamonds: "♦", spades: "♠" };
export function card(c?: Card) {
  if (!c) return '<div class="card back"></div>';
  const s = suits[c.suit];
  return (
    '<div class="card face ' +
    ("♦♥".includes(s) ? "red" : "") +
    '"><b>' +
    c.rank +
    "<small>" +
    s +
    "</small></b><strong>" +
    s +
    "</strong></div>"
  );
}
export function avatar(i: number) {
  const [bg, fur, mask, ear] = [
    ["#915633", "#ec8137", "#fff2c9", "#572e28"],
    ["#596e86", "#e5ebee", "#263446", "#253245"],
    ["#94703b", "#e6a14a", "#fff4d8", "#542d19"],
    ["#776092", "#b1a3c4", "#4c405b", "#46344a"],
    ["#487873", "#486367", "#d7ece3", "#263739"],
    ["#875563", "#e9c2a4", "#fff4d8", "#8f5053"],
  ][i];
  const round = i === 1 || i === 2 || i === 5;
  const eyes = i === 1 || i === 3 ? "white" : "#1c1c24";
  const half =
    "<g>" +
    (round
      ? '<circle cx="23" cy="29" r="15" fill="' +
        ear +
        '"/><circle cx="23" cy="29" r="8" fill="#c78978"/>'
      : '<path d="M12 61L13 9Q14 5 41 28" fill="' +
        fur +
        '"/><path d="M18 45V19L34 32" fill="' +
        ear +
        '"/>') +
    "</g>";
  const detail =
    '<path d="M10 63Q18 47 39 61L50 71V91Q24 87 10 63" fill="' +
    (i === 1 || i === 3 ? fur : mask) +
    '"/>' +
    (i === 1 || i === 3
      ? '<ellipse cx="32" cy="54" rx="14" ry="17" transform="rotate(32 32 54)" fill="' +
        mask +
        '"/>'
      : "") +
    (i === 2
      ? '<path d="M27 29l13 17-5-21M10 52l14 5-13 3" fill="' + ear + '"/>'
      : "") +
    '<ellipse cx="34" cy="54" rx="4" ry="5.6" fill="' +
    eyes +
    '"/><circle cx="35" cy="52" r="1.5" fill="#fff"/>';
  const pair = (v: string) =>
    v + '<g transform="translate(100 0) scale(-1 1)">' + v + "</g>";
  return (
    '<svg viewBox="0 0 100 100" style="background:' +
    bg +
    '">' +
    pair(half) +
    '<path d="M9 65Q9 23 50 22Q91 23 91 65L73 83L50 94L27 83Z" fill="' +
    fur +
    '"/>' +
    pair(detail) +
    '<ellipse cx="50" cy="72" rx="15" ry="11" fill="#fff0da"/><path d="M43 65Q50 62 57 65Q57 69 50 72Q43 69 43 65" fill="#201c20"/><path d="M50 71v4m-6 0q3 4 6 0q3 4 6 0" stroke="#382528" fill="none" stroke-width="2"/></svg>'
  );
}
