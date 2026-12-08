import { randomUUID } from "node:crypto";
import type { Namespace } from "socket.io";
import type { AnswerResultEvent, MatchEndEvent, MatchStartEvent, Reaction, ReactionEvent, PlayMode, PlaySeat, Standing } from "@project/api-contract";
import { answerFromPlay, checkItemAnswer, playItemOf, translateItem, type Item, type ItemAnswer, type OptionOrder, type Track } from "@project/content-model";
import { createMatch, GAME_VARIANTS, isLastRound, isRoundOver, markLeft, outcomeOf, playersRemaining, recordAnswer, roundEndsAt, standings, startNextRound, type GameVariant, type MatchState } from "@project/match-engine";
import { logError } from "../../utils/logger.js";
import { runGuarded } from "../../utils/runGuarded.js";
import type { PlayableItem } from "./playItems.js";
import { revealFor, shuffledOptionOrder, shuffledOutputLines } from "./revealAnswer.js";

/** A recorded player's answers, replayed by a ghost seat (SPEC 6.3). */
export type GhostScript = { participantId: string; answers: ({ correct: boolean; responseMs: number } | null)[] };
/** `language` is the one the player's questions are asked in; it is never sent to other players. */
export type LiveSeat = PlaySeat & { language: string; pingMs: number; ghost?: GhostScript };
/** What kind of game it is: the mode, the variant (SPEC 6.8), the track and the room it came from. */
export type GameSetup = { mode: PlayMode; variant: GameVariant; track: Track; roomCode: string | null };
export type MatchResult = GameSetup & { matchId: string; items: Item[]; state: MatchState; seats: LiveSeat[]; startedAt: Date };
type Reward = Omit<MatchEndEvent, "matchId" | "standings">;
/** What the registry does when a game ends: store it and pay it out, then learn each player's result. */
export type MatchEndHandlers = { persist: (result: MatchResult) => Promise<Map<string, Reward>>; ended: (userId: string, event: MatchEndEvent) => void };

const COUNTDOWN_MS = 3000;
const BETWEEN_ROUNDS_MS = 3500;
/** A disconnected player keeps their seat this long; the game does not pause (SPEC 6.7). */
const RECONNECT_GRACE_MS = 20_000;

/**
 * One running game: the server's clock decides every round, each player sees options in their
 * own order, the right answer is revealed only when the round ends, and a player who drops out
 * has a grace period before they count as having left.
 */
export class LiveMatch {
  private state: MatchState;
  private optionOrders: OptionOrder[][];
  private timers = new Set<NodeJS.Timeout>();
  private graceTimers = new Map<string, NodeJS.Timeout>();
  private finished = false;
  private readonly startedAt = new Date();
  /** One random token per round stands in for the item's id on the wire (SPEC 6.9). */
  private readonly roundTokens: string[];

  constructor(
    readonly id: string,
    readonly game: GameSetup,
    readonly seats: LiveSeat[],
    private readonly items: PlayableItem[],
    private readonly play: Namespace,
    private readonly handlers: MatchEndHandlers,
  ) {
    this.state = createMatch(seats.map((seat) => ({ id: seat.userId, pingMs: seat.pingMs })), items.map((item) => ({ id: item.id, timeLimitMs: this.timeLimitSecOf(item) * 1000 })));
    this.optionOrders = seats.map(() => items.map((item) => shuffledOptionOrder(item)));
    this.roundTokens = items.map(() => randomUUID());
  }

  /** A variant's fixed timer, or the item's own. */
  private timeLimitSecOf(item: Item): number {
    return GAME_VARIANTS[this.game.variant].timerSec ?? item.timeLimitSec ?? 30;
  }

  private toUser(userId: string, event: string, payload: unknown): void {
    this.play.to(`user:${userId}`).emit(event, payload);
  }

  /** Every timer of the game runs guarded: one broken item ends in a log line, not in a crashed server. */
  private later(delayMs: number, action: () => unknown): void {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      void runGuarded("match-timer", action);
    }, delayMs);
    this.timers.add(timer);
  }

  private standingsNow(): Standing[] {
    return standings(this.state).map((player) => ({ userId: player.playerId, points: player.points, correct: player.correct, place: player.place, left: player.left }));
  }

  private startEvent(startsAt: number): MatchStartEvent {
    const seats = this.seats.map(({ pingMs: _ping, ghost: _ghost, language: _language, ...shown }) => shown);
    const { mode, variant, track } = this.game;
    return { matchId: this.id, mode, variant, track, seats, rounds: this.items.length, startsAt, ghostOf: this.seats.find((seat) => seat.isGhost)?.username };
  }

  /** Sends the start with a shared countdown timestamp, then the first round when it reaches zero. */
  start(): void {
    const event = this.startEvent(Date.now() + COUNTDOWN_MS);
    for (const seat of this.seats) this.toUser(seat.userId, "match:start", event);
    this.later(COUNTDOWN_MS, () => this.startRound());
  }

  private sendRound(seatIndex: number): void {
    const seat = this.seats[seatIndex];
    const item = this.items[this.state.round];
    const shown = playItemOf(translateItem(item, item.translations[seat.language]), this.roundTokens[this.state.round], this.optionOrders[seatIndex][this.state.round], shuffledOutputLines(item));
    // Bug Hunt asks only for the line, so the replacement lines are not sent.
    const view = { ...shown, timeLimitSec: this.timeLimitSecOf(item), options: this.game.variant === "bug-hunt" ? undefined : shown.options };
    this.toUser(seat.userId, "round:start", { matchId: this.id, round: this.state.round, item: view, endsAt: roundEndsAt(this.state) });
  }

  private startRound(): void {
    if (this.finished) return;
    this.state = startNextRound(this.state, Date.now());
    const round = this.state.round;
    this.seats.forEach((seat, index) => (seat.isGhost ? this.scheduleGhost(seat, round) : this.sendRound(index)));
    this.later(this.state.timersMs[round] + 50, () => this.endRound(round));
  }

  private scheduleGhost(seat: LiveSeat, round: number): void {
    const recorded = seat.ghost?.answers[round];
    if (recorded) this.later(recorded.responseMs, () => this.applyAnswer(seat.userId, round, recorded.correct));
  }

  private applyAnswer(userId: string, round: number, correct: boolean): AnswerResultEvent {
    if (this.finished || round !== this.state.round) return { round, outcome: "closed", points: 0, responseMs: null };
    const applied = recordAnswer(this.state, userId, correct, Date.now());
    this.state = applied.state;
    const answer = this.state.answers[round][userId];
    const result: AnswerResultEvent = { round, outcome: applied.outcome, points: answer?.points ?? 0, responseMs: applied.outcome === "closed" ? null : (answer?.responseMs ?? null) };
    this.toUser(userId, "answer:result", result);
    const answered = Object.keys(this.state.answers[round]);
    for (const seat of this.seats) this.toUser(seat.userId, "round:progress", { matchId: this.id, round, answeredUserIds: answered });
    if (isRoundOver(this.state, Date.now())) this.endRound(round);
    return result;
  }

  /** The player's recorded answer of the running round as they last heard it, or null before any. */
  private recordedResult(userId: string): AnswerResultEvent | null {
    const recorded = this.state.answers[this.state.round]?.[userId];
    return recorded ? { round: this.state.round, outcome: outcomeOf(recorded), points: recorded.points, responseMs: recorded.responseMs } : null;
  }

  /**
   * A player's answer, in their own option order; anything malformed or out of turn is closed. An
   * attempt the server already counted (the app resends after a drop) is answered again, not counted.
   */
  answer(userId: string, round: number, attempt: number, answer: ItemAnswer): AnswerResultEvent {
    const seatIndex = this.seats.findIndex((seat) => seat.userId === userId && !seat.isGhost);
    const closed: AnswerResultEvent = { round, outcome: "closed", points: 0, responseMs: null };
    if (seatIndex < 0 || round !== this.state.round || this.finished) return closed;
    const recorded = this.recordedResult(userId);
    if (recorded && (this.state.answers[round][userId]?.attempts ?? 0) >= attempt) {
      this.toUser(userId, "answer:result", recorded);
      return recorded;
    }
    const item = this.items[round];
    if (this.game.variant === "bug-hunt") return this.applyAnswer(userId, round, answer.kind === "bugFix" && answer.line === item.solution.bugLine);
    const real = answerFromPlay(answer, this.optionOrders[seatIndex][round]);
    return this.applyAnswer(userId, round, real !== null && checkItemAnswer(item, real).correct);
  }

  private endRound(round: number): void {
    if (this.finished || round !== this.state.round || this.state.roundStartedAt === null) return;
    this.state = { ...this.state, roundStartedAt: null };
    const points = Object.fromEntries(this.seats.map((seat) => [seat.userId, this.state.answers[round][seat.userId]?.points ?? 0]));
    this.seats.forEach((seat, index) => this.toUser(seat.userId, "round:end", { matchId: this.id, round, ...revealFor(this.items[round], this.optionOrders[index][round]), points, standings: this.standingsNow() }));
    if (isLastRound(this.state) || playersRemaining(this.state) < 2) this.later(BETWEEN_ROUNDS_MS, () => this.finish());
    else this.later(BETWEEN_ROUNDS_MS, () => this.startRound());
  }

  /** A deliberate leave, or a grace period that ran out: ranked last, and the game goes on while two remain. */
  leave(userId: string): void {
    if (this.finished || !this.seats.some((seat) => seat.userId === userId) || this.hasLeft(userId)) return;
    this.state = markLeft(this.state, userId);
    for (const seat of this.seats) this.toUser(seat.userId, "match:player-left", { matchId: this.id, userId });
    const humansLeft = this.state.players.filter((player) => !player.left && !this.seats.find((seat) => seat.userId === player.id)?.isGhost).length;
    if (playersRemaining(this.state) < 2 || humansLeft === 0) void runGuarded("match-finish", () => this.finish());
    else if (this.state.roundStartedAt !== null && isRoundOver(this.state, Date.now())) this.endRound(this.state.round);
  }

  /** A preset reaction goes to every human in the game, the sender included (SPEC 5.4). */
  react(userId: string, reaction: Reaction): void {
    if (this.finished || !this.seats.some((seat) => seat.userId === userId)) return;
    const event: ReactionEvent = { matchId: this.id, userId, reaction };
    for (const seat of this.seats) if (!seat.isGhost) this.toUser(seat.userId, "match:reaction", event);
  }

  /** The player's last connection dropped: their seat waits out the grace; an older grace timer is replaced. */
  disconnected(userId: string): void {
    if (this.finished) return;
    clearTimeout(this.graceTimers.get(userId));
    this.graceTimers.set(userId, setTimeout(() => void runGuarded("match-grace", () => this.leave(userId)), RECONNECT_GRACE_MS));
  }

  /** On reconnect the server sends the full picture again; it is the source of truth (SPEC 6.7). */
  reconnected(userId: string): void {
    const grace = this.graceTimers.get(userId);
    if (grace) clearTimeout(grace);
    this.graceTimers.delete(userId);
    const seatIndex = this.seats.findIndex((seat) => seat.userId === userId);
    if (seatIndex < 0 || this.finished) return;
    this.toUser(userId, "match:start", this.startEvent(this.startedAt.getTime()));
    if (this.state.roundStartedAt === null) return;
    this.sendRound(seatIndex);
    this.toUser(userId, "round:progress", { matchId: this.id, round: this.state.round, answeredUserIds: Object.keys(this.state.answers[this.state.round] ?? {}) });
    // An answer sent just before the drop: the app learns whether it counted and how many tries are left.
    const recorded = this.recordedResult(userId);
    if (recorded) this.toUser(userId, "answer:result", recorded);
  }

  /** Saving can fail (the database is down): the players still get their standings, without rewards. */
  private async finish(): Promise<void> {
    if (this.finished) return;
    this.finished = true;
    for (const timer of [...this.timers, ...this.graceTimers.values()]) clearTimeout(timer);
    const final = this.standingsNow();
    let rewards = new Map<string, Reward>();
    try {
      rewards = await this.handlers.persist({ ...this.game, matchId: this.id, items: this.items, state: this.state, seats: this.seats, startedAt: this.startedAt });
    } catch (error) {
      logError("[PLAY]", error, { context: "persist-match", matchId: this.id });
    }
    for (const seat of this.seats) {
      if (seat.isGhost) continue;
      const event: MatchEndEvent = { matchId: this.id, standings: final, ...(rewards.get(seat.userId) ?? { ratingChange: null, xpEarned: 0 }) };
      this.toUser(seat.userId, "match:end", event);
      this.handlers.ended(seat.userId, event);
    }
  }

  get isFinished(): boolean {
    return this.finished;
  }

  /** Whether the player left or ran out of grace: they are out of this game, which may go on. */
  hasLeft(userId: string): boolean {
    return this.state.players.some((player) => player.id === userId && player.left);
  }

  get userIds(): string[] {
    return this.seats.filter((seat) => !seat.isGhost).map((seat) => seat.userId);
  }
}
