import { useEffect, useRef, useState } from 'react';
import { Easing, FadeIn, FadeInDown, FadeInRight, useReducedMotion } from 'react-native-reanimated';

const OUT = Easing.out(Easing.cubic);

/** 다음은 오른쪽, 이전은 왼쪽에서 들어온다. */
export const enterStep = (from: 1 | -1) =>
  FadeInRight.duration(280)
    .easing(OUT)
    .withInitialValues({ opacity: 0, transform: [{ translateX: from * 32 }] });

/** 차례로 나타나는 줄. */
export const enterRow = (delay: number) =>
  FadeInDown.duration(320)
    .delay(delay)
    .easing(OUT)
    .withInitialValues({ opacity: 0, transform: [{ translateY: 16 }] });

export const enterMark = (delay = 0) => FadeIn.duration(180).delay(delay).easing(OUT);

const COUNT_MS = 400;

/** 숫자가 바뀌면 이전 값에서 굴러간다. `instant` 면 바로 바뀐다. */
export function useCount(target: number, instant = false): number {
  const reduced = useReducedMotion();
  const skip = instant || reduced;
  const [shown, setShown] = useState(target);
  const now = useRef(target);

  useEffect(() => {
    if (skip) {
      now.current = target;
      return;
    }
    const from = now.current;
    if (from === target) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick() {
      const t = Math.min(1, (performance.now() - start) / COUNT_MS);
      now.current = t === 1 ? target : Math.round(from + (target - from) * (1 - (1 - t) ** 3));
      setShown(now.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    });

    return () => cancelAnimationFrame(frame);
  }, [target, skip]);

  return skip ? target : shown;
}
