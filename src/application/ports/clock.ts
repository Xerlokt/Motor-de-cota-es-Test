export interface Clock {
  agora(): Date;
}
export const systemClock: Clock = { agora: () => new Date() };
