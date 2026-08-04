export const ARRIVAL_ENTER_M = 20;
export const ARRIVAL_EXIT_M = 30;

export function isArrived(
  distanceMeters: number | null,
  wasArrived: boolean,
): boolean {
  if (distanceMeters === null) return wasArrived;
  return wasArrived
    ? distanceMeters <= ARRIVAL_EXIT_M
    : distanceMeters < ARRIVAL_ENTER_M;
}
