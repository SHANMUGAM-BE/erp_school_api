import type { Clock } from "../../application/auth/ports/clock";

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}
