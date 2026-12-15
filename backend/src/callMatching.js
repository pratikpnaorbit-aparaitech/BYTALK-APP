import { randomUUID } from 'node:crypto';

export class RandomMatchTickets {
  constructor({ ttlMs = 2 * 60 * 1000, now = Date.now } = {}) {
    this.ttlMs = ttlMs;
    this.now = now;
    this.tickets = new Map();
    this.callerTickets = new Map();
  }

  issue(callerId, recipientId) {
    const caller = String(callerId || '');
    const recipient = String(recipientId || '');
    if (!caller || !recipient || caller === recipient) {
      throw new Error('Random-match tickets require distinct participants.');
    }

    this.cleanupExpired();
    const previousToken = this.callerTickets.get(caller);
    if (previousToken) this.tickets.delete(previousToken);

    const token = randomUUID();
    this.tickets.set(token, {
      caller,
      recipient,
      expiresAt: this.now() + this.ttlMs,
    });
    this.callerTickets.set(caller, token);
    return token;
  }

  matches(token, callerId, recipientId) {
    const ticket = this.tickets.get(String(token || ''));
    if (!ticket) return false;
    if (ticket.expiresAt <= this.now()) {
      this.deleteTicket(String(token));
      return false;
    }
    return ticket.caller === String(callerId) && ticket.recipient === String(recipientId);
  }

  consume(token, callerId, recipientId) {
    if (!this.matches(token, callerId, recipientId)) return false;
    this.deleteTicket(String(token));
    return true;
  }

  cleanupExpired() {
    const now = this.now();
    for (const [token, ticket] of this.tickets) {
      if (ticket.expiresAt <= now) this.deleteTicket(token);
    }
  }

  deleteTicket(token) {
    const ticket = this.tickets.get(token);
    if (!ticket) return;
    this.tickets.delete(token);
    if (this.callerTickets.get(ticket.caller) === token) {
      this.callerTickets.delete(ticket.caller);
    }
  }
}
