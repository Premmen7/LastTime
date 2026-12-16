import { type Stop, type Length, files } from "./sources";

const stops: [number, number, Length][][] = [
  [[1,1,"short"], [1,5,"standard"], [1,9,"detailed"], [2,10,"standard"]],
  [[1,2,"short"], [1,4,"standard"], [2,4,"detailed"], [4,10,"short"]],
  [[1,1,"standard"], [1,4,"detailed"], [2,13,"short"], [5,16,"detailed"]],
  [[1,1,"short"], [1,5,"detailed"], [1,9,"standard"], [2,9,"short"]],
  [[1,1,"detailed"], [1,4,"short"], [1,7,"standard"], [1,10,"standard"]],
];
export const suite: Stop[] = stops.flatMap((group, i) => group.map(([season, episode, length]) =>
  ({ show: files[i], season, episode, length })));
