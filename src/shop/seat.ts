import type { Ticket } from "#/net/index.ts";

const NAME = "dombalda.seat";

export function seatLeft(): Ticket | undefined {
  const kept = sessionStorage.getItem(NAME);
  return kept ? (JSON.parse(kept) as Ticket) : undefined;
}

export function keepSeat(ticket: Ticket | undefined): void {
  if (ticket) sessionStorage.setItem(NAME, JSON.stringify(ticket));
  else sessionStorage.removeItem(NAME);
}
