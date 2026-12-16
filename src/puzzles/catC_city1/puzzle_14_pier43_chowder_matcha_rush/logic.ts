import type { SleuthMode } from "../../../contracts/puzzles.js";
import {
  NO_FX,
  seededRandom,
  type Fx,
  type MachineState,
  type PuzzleLogic,
} from "../../catA_electrical/kit/machine.js";

/**
 * Puzzle 14 — Pier 43 Sourdough Chowder & Startup Matcha Rush (pure logic).
 *
 * A repeatable lunch-rush chore. Order tickets hang on the rail; one tray is assembled at a time
 * from the prep stations, then the service bell sends it out.
 *
 *   Food   — a sourdough boule must be hollowed, then toasted (2.2 s toasted, 4.8 s extra dark,
 *            9 s charcoal) BEFORE chowder or cioppino is ladled into it; Dungeness crab takes two
 *            whacks of the cracker and rides its own plate; chives and tabasco go on last.
 *   Drinks — ceremonial matcha needs three turns of the bamboo whisk; nitro cold brew pours
 *            straight from the tap; oat milk and the syrup pump (none / half / full) are modifiers.
 *
 * A tray that matches a waiting ticket earns a silver quarter. Five accurate orders in a row win
 * the roll of quarters. A wrong tray is refused and the streak resets. If the rush clock runs out
 * the counter simply re-opens for a second seating: there is no failure state.
 *
 *   Amateur — two tickets at a time with long patience, single-modifier orders, a walk-out does
 *             not cost the streak (the view also shimmers the next correct station).
 *   Master  — three tickets at a time on a brisk clock, multi-modifier founder orders (drink plus
 *             boule), and a walk-out breaks the streak.
 *
 * Time only enters through `tick` actions and tickets come from a seeded generator, so a winning
 * script replays identically.
 */

export const STATION_IDS = [
  "boule",
  "knife",
  "toaster",
  "chowder",
  "cioppino",
  "crab",
  "chives",
  "tabasco",
  "matcha",
  "whisk",
  "oat",
  "sweet",
  "cold_brew",
  "trash",
  "serve",
] as const;
export type StationId = (typeof STATION_IDS)[number];

export type Soup = "chowder" | "cioppino";
export type DrinkBase = "matcha" | "cold_brew";
export type SweetLevel = 0 | 1 | 2;
/** 0 raw, 1 toasted, 2 extra dark, 3 charcoal. */
export type ToastLevel = 0 | 1 | 2 | 3;

export const TOASTED_MS = 2200;
export const DARK_MS = 4800;
export const BURNT_MS = 9000;
export const WHISKS_NEEDED = 3;
export const STREAK_TO_WIN = 5;

export interface RushRules {
  readonly queueSize: number;
  readonly patienceMs: number;
  readonly rushMs: number;
  readonly walkOutBreaksStreak: boolean;
}

export const RUSH_RULES: Readonly<Record<SleuthMode, RushRules>> = {
  amateur: { queueSize: 2, patienceMs: 90_000, rushMs: 240_000, walkOutBreaksStreak: false },
  master: { queueSize: 3, patienceMs: 48_000, rushMs: 150_000, walkOutBreaksStreak: true },
};

export interface FoodSpec {
  readonly dish: Soup | "crab";
  /** Boule toasted extra dark (bowls only). */
  readonly dark: boolean;
  readonly chives: boolean;
  readonly tabasco: boolean;
}

export interface DrinkSpec {
  readonly base: DrinkBase;
  readonly oat: boolean;
  readonly sweet: SweetLevel;
}

export type Patron = "dock" | "founder";

export interface Ticket {
  /** Number written on the slip. */
  readonly id: number;
  readonly who: Patron;
  readonly food: FoodSpec | null;
  readonly drink: DrinkSpec | null;
  readonly patienceMs: number;
  readonly maxPatienceMs: number;
}

export interface TrayBoule {
  readonly hollowed: boolean;
  readonly toast: 0 | 1 | 2;
}

export interface TrayDrink {
  readonly base: DrinkBase;
  readonly whisks: number;
  readonly oat: boolean;
  readonly sweet: SweetLevel;
}

export interface Tray {
  readonly boule: TrayBoule | null;
  readonly soup: Soup | null;
  /** 0 none, 1 whole crab on the block, 2 cracked and plated. */
  readonly crab: 0 | 1 | 2;
  readonly chives: boolean;
  readonly tabasco: boolean;
  readonly drink: TrayDrink | null;
}

export const EMPTY_TRAY: Tray = { boule: null, soup: null, crab: 0, chives: false, tabasco: false, drink: null };

export interface RushState extends MachineState {
  /** Which seating this is; a timed-out rush re-opens as the next one. */
  readonly rush: number;
  /** Tickets issued so far this seating. */
  readonly issued: number;
  readonly queue: readonly Ticket[];
  readonly selected: number;
  readonly tray: Tray;
  /** Milliseconds the hollowed boule has been in the toaster oven; null when the oven is empty. */
  readonly toasterMs: number | null;
  readonly streak: number;
  readonly refusals: number;
  readonly rushLeftMs: number;
  /** Last station that did something, and a counter, so the view can pulse it. */
  readonly lastStation: StationId | null;
  readonly stationSeq: number;
}

export type RushAction =
  | { readonly type: "station"; readonly station: StationId }
  | { readonly type: "select"; readonly ticket: number }
  | { readonly type: "tick"; readonly dtMs: number };

export function toastLevelAt(ms: number): ToastLevel {
  return ms >= BURNT_MS ? 3 : ms >= DARK_MS ? 2 : ms >= TOASTED_MS ? 1 : 0;
}

/* ------------------------------------------------------------ Tickets */

type Order = Pick<Ticket, "who" | "food" | "drink">;

function bowl(dish: Soup, extra: Partial<Omit<FoodSpec, "dish">> = {}): FoodSpec {
  return { dish, dark: false, chives: false, tabasco: false, ...extra };
}
function crab(tabasco: boolean): FoodSpec {
  return { dish: "crab", dark: false, chives: false, tabasco };
}

/** Amateur: one thing per ticket, at most one modifier. */
const AMATEUR_MENU: readonly Order[] = [
  { who: "dock", food: bowl("chowder", { chives: true }), drink: null },
  { who: "founder", food: null, drink: { base: "matcha", oat: true, sweet: 0 } },
  { who: "dock", food: crab(true), drink: null },
  { who: "founder", food: null, drink: { base: "cold_brew", oat: false, sweet: 1 } },
  { who: "dock", food: bowl("cioppino", { tabasco: true }), drink: null },
  { who: "founder", food: bowl("chowder", { dark: true }), drink: null },
  { who: "dock", food: crab(false), drink: null },
];

/** Master: dockworkers pile on the fixings, founders order a hyper-specific drink plus a boule. */
const MASTER_MENU: readonly Order[] = [
  { who: "dock", food: bowl("chowder", { dark: true, chives: true, tabasco: true }), drink: null },
  { who: "founder", food: null, drink: { base: "matcha", oat: true, sweet: 1 } },
  { who: "founder", food: bowl("chowder", { dark: true }), drink: { base: "cold_brew", oat: false, sweet: 1 } },
  { who: "dock", food: bowl("cioppino", { chives: true, tabasco: true }), drink: null },
  { who: "founder", food: crab(false), drink: { base: "matcha", oat: true, sweet: 0 } },
  { who: "founder", food: null, drink: { base: "cold_brew", oat: true, sweet: 2 } },
  { who: "dock", food: crab(true), drink: { base: "cold_brew", oat: false, sweet: 0 } },
];

function menuIndex(mode: SleuthMode, rush: number, n: number, size: number): number {
  const seed = (mode === "master" ? 0x5eed43 : 0x9e3779) + rush * 7919 + n * 104729;
  return Math.floor(seededRandom(seed)() * size) % size;
}

/** The n-th ticket of a seating. Pure: the same (mode, rush, n) always writes the same slip. */
export function makeTicket(mode: SleuthMode, rush: number, n: number): Ticket {
  const menu = mode === "master" ? MASTER_MENU : AMATEUR_MENU;
  let index = menuIndex(mode, rush, n, menu.length);
  // Do not hand the counter the same order twice running.
  if (n > 0 && index === menuIndex(mode, rush, n - 1, menu.length)) index = (index + 1) % menu.length;
  const order = menu[index] as Order;
  const patienceMs = RUSH_RULES[mode].patienceMs;
  return { id: rush * 20 + n + 1, ...order, patienceMs, maxPatienceMs: patienceMs };
}

const SWEET_WORD: Readonly<Record<SweetLevel, string>> = { 0: "Unsweetened", 1: "Half-sweet", 2: "Full-sweet" };

function foodText(food: FoodSpec, who: Patron): string {
  if (food.dish === "crab") return `cracked Dungeness crab${food.tabasco ? ", extra tabasco" : ", no sauce"}`;
  const soup = food.dish === "chowder" ? "clam chowder" : "cioppino";
  const boule = food.dark ? "sourdough boule extra dark" : "toasted sourdough boule";
  const chives = food.chives ? ", chives on top" : who === "founder" ? ", hold the chives" : ", no chives";
  return `${soup}, ${boule}${chives}${food.tabasco ? ", extra tabasco" : ""}`;
}

function drinkText(drink: DrinkSpec): string {
  const name = drink.base === "matcha" ? "ceremonial matcha" : "nitro cold brew";
  return `${SWEET_WORD[drink.sweet]} ${drink.oat ? "oat-milk " : ""}${name}`;
}

/** The order as scrawled on the slip. */
export function ticketText(ticket: Pick<Ticket, "who" | "food" | "drink">): string {
  const parts: string[] = [];
  if (ticket.drink) parts.push(drinkText(ticket.drink));
  if (ticket.food) parts.push(foodText(ticket.food, ticket.who));
  const text = parts.join(", plus ");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}${ticket.who === "dock" ? "!" : "."}`;
}

/* ------------------------------------------------------------ Matching */

export function isTrayEmpty(tray: Tray): boolean {
  return !tray.boule && !tray.soup && tray.crab === 0 && !tray.drink;
}

export function trayMatches(tray: Tray, toasterMs: number | null, ticket: Ticket): boolean {
  if (toasterMs !== null) return false; // Its boule is still in the oven.
  const { food, drink } = ticket;
  if (!food) {
    if (tray.boule || tray.soup || tray.crab !== 0) return false;
  } else if (food.dish === "crab") {
    if (tray.crab !== 2 || tray.boule || tray.soup) return false;
    if (tray.tabasco !== food.tabasco || tray.chives !== food.chives) return false;
  } else {
    if (!tray.boule?.hollowed || tray.boule.toast !== (food.dark ? 2 : 1)) return false;
    if (tray.soup !== food.dish || tray.crab !== 0) return false;
    if (tray.tabasco !== food.tabasco || tray.chives !== food.chives) return false;
  }
  if (!drink) return tray.drink === null;
  if (!tray.drink || tray.drink.base !== drink.base) return false;
  if (drink.base === "matcha" && tray.drink.whisks < WHISKS_NEEDED) return false;
  return tray.drink.oat === drink.oat && tray.drink.sweet === drink.sweet;
}

/**
 * The next correct station for the selected ticket, `"trash"` when the tray cannot become that
 * order any more, or null while the only thing to do is wait for the toaster. Drives the Amateur
 * shimmer and builds the canonical winning script.
 */
export function nextStation(state: RushState): StationId | null {
  const ticket = state.queue[state.selected];
  if (!ticket || state.status !== "open") return null;
  const { tray, toasterMs } = state;
  const { food, drink } = ticket;
  const wantsBowl = food !== null && food.dish !== "crab";
  const target = food?.dark ? 2 : 1;

  if (toasterMs !== null && (!wantsBowl || toastLevelAt(toasterMs) > target)) return "toaster";
  if (!wantsBowl && (tray.boule || tray.soup)) return "trash";
  if (food?.dish !== "crab" && tray.crab > 0) return "trash";
  if (wantsBowl && ((tray.soup !== null && tray.soup !== food.dish) || (tray.boule !== null && tray.boule.toast > target))) {
    return "trash";
  }
  if (tray.drink && (!drink || tray.drink.base !== drink.base)) return "trash";

  let waiting = false;
  if (wantsBowl) {
    if (toasterMs !== null) {
      if (toastLevelAt(toasterMs) >= target) return "toaster";
      waiting = true;
    } else if (!tray.boule) return "boule";
    else if (!tray.boule.hollowed) return "knife";
    else if (tray.boule.toast < target) return "toaster";
    else if (!tray.soup) return food.dish as Soup;
    else if (tray.chives !== food.chives) return "chives";
    else if (tray.tabasco !== food.tabasco) return "tabasco";
  } else if (food) {
    if (tray.crab < 2) return "crab";
    if (tray.tabasco !== food.tabasco) return "tabasco";
    if (tray.chives !== food.chives) return "chives";
  }
  if (drink) {
    if (!tray.drink) return drink.base;
    if (drink.base === "matcha" && tray.drink.whisks < WHISKS_NEEDED) return "whisk";
    if (tray.drink.oat !== drink.oat) return "oat";
    if (tray.drink.sweet !== drink.sweet) return "sweet";
  }
  return waiting ? null : "serve";
}

/* ------------------------------------------------------------- Reducer */

const REFUSALS: readonly string[] = [
  "Sent back! Nobody on the rail ordered that. The streak is gone.",
  "A crabber squints at the tray. \"That ain't mine, kid.\" Streak lost.",
  "\"This is not what my calendar invite specified.\" Refused. Streak lost.",
  "The whole line shakes its head in unison. Wrong order: streak lost.",
];

const SERVED: Readonly<Record<Patron, readonly string[]>> = {
  dock: [
    "CLINK. A crab fisherman slaps down a silver quarter and grunts approval.",
    "CLINK. \"Now that's a bowl.\" One silver quarter in the jar.",
  ],
  founder: [
    "CLINK. The founder photographs it from three angles, then tips a silver quarter.",
    "CLINK. \"Shipping this energy to the whole team.\" One silver quarter.",
  ],
};

function freshQueue(mode: SleuthMode, rush: number): Ticket[] {
  return Array.from({ length: RUSH_RULES[mode].queueSize }, (_, n) => makeTicket(mode, rush, n));
}

/** A caption-only response: nothing on the counter changed. */
function refuse(state: RushState, say: string): RushState {
  return { ...state, fx: [{ say }] };
}

function did(state: RushState, station: StationId, patch: Partial<RushState>, fx: Fx): RushState {
  return { ...state, ...patch, lastStation: station, stationSeq: state.stationSeq + 1, fx: [fx] };
}

function serve(state: RushState): RushState {
  if (state.toasterMs === null && isTrayEmpty(state.tray)) {
    return refuse(state, "DING! ...for an empty tray. The line stares. Build an order first.");
  }
  const order = [state.selected, ...state.queue.map((_, index) => index)];
  const slot = order.find((index) => {
    const ticket = state.queue[index];
    return ticket !== undefined && trayMatches(state.tray, state.toasterMs, ticket);
  });
  if (slot === undefined) {
    return did(
      state,
      "serve",
      { streak: 0, refusals: state.refusals + 1 },
      {
        cue: "sfx_locked_latch_rattle",
        rumble: "electric_arc_buzz",
        say: REFUSALS[state.refusals % REFUSALS.length] as string,
      },
    );
  }
  const ticket = state.queue[slot] as Ticket;
  const streak = state.streak + 1;
  const queue = state.queue.map((entry, index) => (index === slot ? makeTicket(state.mode, state.rush, state.issued) : entry));
  const lines = SERVED[ticket.who];
  const next = did(
    state,
    "serve",
    { queue, issued: state.issued + 1, tray: EMPTY_TRAY, streak },
    {
      cue: "sfx_coin_slot_clink",
      rumble: "default",
      say: `${lines[ticket.id % lines.length] as string} (${streak} of ${STREAK_TO_WIN})`,
    },
  );
  if (streak < STREAK_TO_WIN) return next;
  return {
    ...next,
    status: "solved",
    fx: [
      {
        cue: "sfx_coin_slot_clink",
        rumble: "default",
        say: "Five in a row! {{suspects.suspect_wharf.firstName}} slides a paper roll of silver quarters across the counter.",
      },
    ],
  };
}

function workStation(state: RushState, station: StationId): RushState {
  const { tray, toasterMs } = state;
  const hasFood = tray.soup !== null || tray.crab > 0;

  switch (station) {
    case "boule":
      if (tray.boule || toasterMs !== null) return refuse(state, "One boule at a time: there is already a loaf on the go.");
      if (tray.crab > 0) return refuse(state, "The crab plate is in the way. Send it out or start the tray over.");
      return did(state, station, { tray: { ...tray, boule: { hollowed: false, toast: 0 } } }, {
        rumble: "brass_tumbler_click",
        say: "A round sourdough boule thumps onto the tray.",
      });

    case "knife":
      if (!tray.boule) return refuse(state, "Nothing to hollow. Grab a boule from the bin first.");
      if (tray.boule.hollowed) return refuse(state, "That boule is already a bowl.");
      return did(state, station, { tray: { ...tray, boule: { ...tray.boule, hollowed: true } } }, {
        rumble: "brass_tumbler_click",
        say: "Saw, twist, scoop: the boule is hollowed into a bread bowl.",
      });

    case "toaster": {
      if (toasterMs !== null) {
        const level = toastLevelAt(toasterMs);
        if (level === 3) {
          return did(state, station, { toasterMs: null }, {
            cue: "sfx_glass_fuse_blow",
            rumble: "electric_arc_buzz",
            say: "Charcoal. The seagulls will not even take it. Start a fresh boule.",
          });
        }
        return did(state, station, { toasterMs: null, tray: { ...tray, boule: { hollowed: true, toast: level } } }, {
          rumble: "brass_tumbler_click",
          say:
            level === 0
              ? "Pulled early: the boule is still pale. Back in it goes if you want it toasted."
              : level === 1
                ? "Out of the oven: toasted golden."
                : "Out of the oven: extra dark, just shy of scandalous.",
        });
      }
      if (!tray.boule) return refuse(state, "The oven is empty and so is your hand. Boule first.");
      if (!tray.boule.hollowed) return refuse(state, "Hollow it first, or the middle stays doughy!");
      if (tray.soup) return refuse(state, "Not with soup in it. That is how ovens end careers.");
      if (tray.boule.toast >= 2) return refuse(state, "Any darker and it is a hockey puck.");
      return did(
        state,
        station,
        { toasterMs: tray.boule.toast === 1 ? TOASTED_MS : 0, tray: { ...tray, boule: null } },
        { rumble: "brass_tumbler_click", say: "The bread bowl slides into the toaster oven. Listen for the ding." },
      );
    }

    case "chowder":
    case "cioppino": {
      const name = station === "chowder" ? "clam chowder" : "cioppino";
      if (toasterMs !== null) return refuse(state, "The bowl is still in the oven. Ladle into what, exactly?");
      if (!tray.boule) return refuse(state, "Ladle into what, your hands? Boule first.");
      if (!tray.boule.hollowed || tray.boule.toast === 0) {
        return refuse(state, "Hollow AND toast the boule before ladling, or it turns to soup-soaked sponge.");
      }
      if (tray.soup) return refuse(state, "That bowl is already full to the brim.");
      return did(state, station, { tray: { ...tray, soup: station } }, {
        rumble: "brass_tumbler_click",
        say: `One steaming ladle of ${name} into the bread bowl.`,
      });
    }

    case "crab":
      if (tray.boule || tray.soup || toasterMs !== null) {
        return refuse(state, "Crab rides its own plate. Finish or bin the bread bowl first.");
      }
      if (tray.crab === 2) return refuse(state, "That crab has been cracked quite enough.");
      return did(state, station, { tray: { ...tray, crab: tray.crab === 0 ? 1 : 2 } }, {
        rumble: "heavy_knife_switch_clunk",
        say: tray.crab === 0 ? "A Dungeness crab lands on the block. One more whack to crack it." : "CRACK! Dungeness crab, cracked and plated.",
      });

    case "chives":
      if (!hasFood) return refuse(state, "Chives on an empty tray is just lawn clippings.");
      return did(state, station, { tray: { ...tray, chives: !tray.chives } }, {
        rumble: "brass_tumbler_click",
        say: tray.chives ? "Chives picked back off, one by one." : "A pinch of chives on top.",
      });

    case "tabasco":
      if (tray.soup === null && tray.crab !== 2) return refuse(state, "Nothing here to put tabasco on yet.");
      return did(state, station, { tray: { ...tray, tabasco: !tray.tabasco } }, {
        rumble: "brass_tumbler_click",
        say: tray.tabasco ? "Tabasco dabbed off with a napkin. Nobody saw." : "Shake, shake, shake: extra tabasco.",
      });

    case "matcha":
    case "cold_brew":
      if (tray.drink) return refuse(state, "One drink per tray. Send this one out or start the tray over.");
      return did(state, station, { tray: { ...tray, drink: { base: station, whisks: 0, oat: false, sweet: 0 } } }, {
        rumble: "brass_tumbler_click",
        say:
          station === "matcha"
            ? "Two bamboo scoops of ceremonial matcha into the bowl. Now whisk."
            : "The nitro tap hisses: a cascading cold brew.",
      });

    case "whisk":
      if (tray.drink?.base !== "matcha") return refuse(state, "The bamboo whisk is for matcha. Whisking air impresses no one.");
      if (tray.drink.whisks >= WHISKS_NEEDED) return refuse(state, "Any frothier and it floats away.");
      return did(state, station, { tray: { ...tray, drink: { ...tray.drink, whisks: tray.drink.whisks + 1 } } }, {
        rumble: "brass_tumbler_click",
        say: tray.drink.whisks + 1 >= WHISKS_NEEDED ? "Whisked to a jade froth." : "Whisk, whisk... keep going.",
      });

    case "oat":
      if (!tray.drink) return refuse(state, "Oat milk into what? Make a drink first.");
      return did(state, station, { tray: { ...tray, drink: { ...tray.drink, oat: !tray.drink.oat } } }, {
        rumble: "brass_tumbler_click",
        say: tray.drink.oat ? "Oat milk... un-poured. Do not ask how." : "A swirl of oat milk.",
      });

    case "sweet": {
      if (!tray.drink) return refuse(state, "Syrup needs a drink under it.");
      const sweet = ((tray.drink.sweet + 1) % 3) as SweetLevel;
      return did(state, station, { tray: { ...tray, drink: { ...tray.drink, sweet } } }, {
        rumble: "brass_tumbler_click",
        say: sweet === 0 ? "Back to unsweetened." : sweet === 1 ? "Half a pump: half-sweet." : "A full pump: full-sweet.",
      });
    }

    case "trash":
      if (isTrayEmpty(tray)) return refuse(state, "The tray is already clean.");
      return did(state, station, { tray: EMPTY_TRAY }, {
        cue: "sfx_floorboard_creak_02",
        rumble: "brass_tumbler_click",
        say: "Tray scraped into the bin. Fresh start.",
      });

    case "serve":
      return serve(state);
  }
}

function tick(state: RushState, dtMs: number): RushState {
  if (!(dtMs > 0)) return state;
  const rules = RUSH_RULES[state.mode];
  const fx: Fx[] = [];

  const rushLeftMs = state.rushLeftMs - dtMs;
  if (rushLeftMs <= 0) {
    const rush = state.rush + 1;
    return {
      ...state,
      rush,
      issued: rules.queueSize,
      queue: freshQueue(state.mode, rush),
      selected: 0,
      tray: EMPTY_TRAY,
      toasterMs: null,
      streak: 0,
      rushLeftMs: rules.rushMs,
      fx: [
        {
          cue: "sfx_sourdough_timer_ding",
          rumble: "cable_bell_resonance",
          say: "The rush clock runs out. {{suspects.suspect_wharf.firstName}} flips the chalkboard: second seating! Fresh tickets, fresh streak.",
        },
      ],
    };
  }

  let toasterMs = state.toasterMs;
  if (toasterMs !== null) {
    const before = toastLevelAt(toasterMs);
    toasterMs += dtMs;
    const after = toastLevelAt(toasterMs);
    if (after !== before) {
      fx.push(
        after === 1
          ? { cue: "sfx_sourdough_timer_ding", rumble: "cable_bell_resonance", say: "DING! The boule is toasted golden." }
          : after === 2
            ? { cue: "sfx_sourdough_timer_ding", rumble: "cable_bell_resonance", say: "DING-DING! Extra dark. Pull it now or lose it." }
            : { cue: "sfx_glass_fuse_blow", rumble: "electric_arc_buzz", say: "Smoke! The boule has gone to charcoal." },
      );
    }
  }

  let issued = state.issued;
  let streak = state.streak;
  const queue = state.queue.map((ticket) => {
    const patienceMs = ticket.patienceMs - dtMs;
    if (patienceMs > 0) return { ...ticket, patienceMs };
    const replacement = makeTicket(state.mode, state.rush, issued);
    issued += 1;
    if (rules.walkOutBreaksStreak) streak = 0;
    fx.push({
      cue: "sfx_floorboard_creak_02",
      say:
        ticket.who === "dock"
          ? `Order ${ticket.id} stomps off down the pier grumbling.${rules.walkOutBreaksStreak ? " Streak lost." : ""}`
          : `Order ${ticket.id} leaves to "circle back offline".${rules.walkOutBreaksStreak ? " Streak lost." : ""}`,
    });
    return replacement;
  });

  return { ...state, rushLeftMs, toasterMs, queue, issued, streak, fx: fx.length > 0 ? fx : NO_FX };
}

function reduce(state: RushState, action: RushAction): RushState {
  if (state.status !== "open") return state;
  switch (action.type) {
    case "tick":
      return tick(state, action.dtMs);
    case "select": {
      if (action.ticket === state.selected || !state.queue[action.ticket]) return state;
      const ticket = state.queue[action.ticket] as Ticket;
      return { ...state, selected: action.ticket, fx: [{ say: `Working order ${ticket.id}: ${ticketText(ticket)}` }] };
    }
    case "station":
      return workStation(state, action.station);
  }
}

function create(mode: SleuthMode): RushState {
  const rules = RUSH_RULES[mode];
  return {
    mode,
    status: "open",
    fx: NO_FX,
    rush: 0,
    issued: rules.queueSize,
    queue: freshQueue(mode, 0),
    selected: 0,
    tray: EMPTY_TRAY,
    toasterMs: null,
    streak: 0,
    refusals: 0,
    rushLeftMs: rules.rushMs,
    lastStation: null,
    stationSeq: 0,
  };
}

const SOLUTION_TICK_MS = 100;
const solutions = new Map<SleuthMode, readonly RushAction[]>();

/**
 * A perfect shift: always work the first ticket, press whatever `nextStation` asks for, and let
 * the clock run only while the toaster is the one thing being waited on.
 */
function solution(mode: SleuthMode): readonly RushAction[] {
  const cached = solutions.get(mode);
  if (cached) return cached;
  const script: RushAction[] = [];
  let state = create(mode);
  for (let step = 0; step < 4000 && state.status === "open"; step += 1) {
    const station = nextStation(state);
    const action: RushAction = station ? { type: "station", station } : { type: "tick", dtMs: SOLUTION_TICK_MS };
    script.push(action);
    state = reduce(state, action);
  }
  solutions.set(mode, script);
  return script;
}

export const chowderRushLogic: PuzzleLogic<RushState, RushAction> = {
  puzzleId: "puzzle_14_pier43_chowder_matcha_rush",
  create,
  reduce,
  ...(import.meta.env?.DEV !== false ? { solution } : {}),
};
