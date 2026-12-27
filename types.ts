export type Suit = "hearts" | "diamonds" | "clubs" | "spades";
export type Rank =
  "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "J" | "Q" | "K" | "A";

export interface Card {
  suit: Suit;
  rank: Rank;
}

export interface HandResult {
  score: number;
  label: string;
  handName: string;
  winningCards: Card[];
}

export type Seat = { name: string; chips: number };
export type Player = Seat & {
  bet: number;
  total: number;
  cards: Card[];
  folded: boolean;
  acted: boolean;
  status: string;
  won: number;
  returned: number;
};
export type Game = {
  players: Player[];
  deck: Card[];
  board: Card[];
  pot: number;
  dealer: number;
  turn: number;
  price: number;
  raise: number;
  hand: number;
  log: string[];
  actions: {
    seat: number;
    street: string;
    text: string;
    aggressive: boolean;
    amount: number;
  }[];
  done: boolean;
};
export type Move = "fold" | "call" | number;
