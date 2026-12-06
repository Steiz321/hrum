// API-контракт між фронтом і воркером. Див. SPEC.md §3–4.
// Змінювати лише окремим узгодженим PR.

export const CATEGORIES = ["Закуски", "Салати", "Гаряче", "Святвечір", "Фрукти"] as const;
export type Category = (typeof CATEGORIES)[number];

export const DISH_ID_RE = /^[a-z0-9-]{1,40}$/;
export type DishId = string;

export type Dish = {
  id: DishId;
  name: string;
  category: Category;
  desc?: string;
  img?: string;
  group?: string;
};

export type VoteValue = 0 | 1 | 2;
export const VOTE_VALUES: readonly VoteValue[] = [0, 1, 2];

// ---- /api/me ----
export type MeUser = { id: string; name: string; photoUrl?: string };
export type Me = {
  user: MeUser;
  votes: Record<DishId, VoteValue>;
  isAdmin: boolean;
  shareUrl: string;
};

// ---- /api/votes/:dishId ----
export type PutVoteBody = { value: VoteValue };
export type OkResponse = { ok: true };

// ---- /api/events ----
export const EVENT_TYPES = [
  "app_open",
  "card_view",
  "swipe",
  "undo",
  "finish",
  "feed_view",
  "share",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];
export const MAX_EVENTS_PER_BATCH = 50;
export const MAX_MS_ON_CARD = 600_000;

export type ClientEvent = {
  type: EventType;
  dishId?: DishId; // обов'язковий для card_view, swipe, undo
  value?: VoteValue; // обов'язковий для swipe
  msOnCard?: number; // 0..MAX_MS_ON_CARD
  clientTs: number; // unix ms
};
export type PostEventsBody = { events: ClientEvent[] };
export type PostEventsResponse = { ok: true; accepted: number };

// ---- /api/results ----
export type Voter = { id: string; name: string; photoUrl?: string; finished: boolean };
export type DishResult = {
  dishId: DishId;
  score: number;
  superLikes: string[]; // userId
  likes: string[]; // userId
  nopes: number;
  rank: number; // 1,1,3 за score
};
export type Results = {
  voters: Voter[];
  totalDishes: number;
  dishes: DishResult[];
};

// ---- /api/admin/overview ----
export type AdminUser = {
  id: string;
  name: string;
  voted: number;
  finished: boolean;
  lastSeen: number;
};
export type AdminOverview = {
  users: AdminUser[];
  matrix: Record<string, Record<DishId, VoteValue>>;
  avgMsOnCard: Record<DishId, number>;
  undos: Record<DishId, number>;
};

// ---- /api/health ----
export type Health = { ok: true };

// ---- помилки ----
export type ApiErrorCode = "unauthorized" | "forbidden" | "not_found" | "bad_request" | "internal";
export type ApiError = { error: { code: ApiErrorCode; message: string } };

// ---- auth ----
export const DEV_USER_HEADER = "X-Dev-User";
export const DEV_USER_MAX_LEN = 32;
