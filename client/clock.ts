// Shows seconds as minutes and seconds. Example: clock(95.4) = "1:35".
export function clock(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}
