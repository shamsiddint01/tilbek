/** A right answer grows for a moment, a wrong one shakes its head. */
export function answerMotion(isRight: boolean, isWrong: boolean) {
  return {
    animate: isRight
      ? { scale: [1, 1.05, 1], x: 0 }
      : isWrong
        ? { scale: 1, x: [0, -10, 9, -6, 4, 0] }
        : { scale: 1, x: 0 },
    transition: { duration: 0.42 },
    whileTap: { scale: 0.97 },
  }
}
