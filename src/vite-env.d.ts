/// <reference types="vite/client" />

declare module 'd3-interpolate' {
  export type InterpolatorFactory<T, U> = (a: T, b: T) => (t: number) => U;
  export const interpolateLab: InterpolatorFactory<string, string>;
}
