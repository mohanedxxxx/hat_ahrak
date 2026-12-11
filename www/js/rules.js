/* قواعد حسابية صغيرة ومعزولة عشان تتختبر بسهولة. */
const GameRules = (() => {
  function transferAmount(requestedAmount) {
    // التحويلات المحددة على الكارت تُنفّذ بقيمتها كاملة؛ الرصيد ممكن ينزل للسالب.
    return Math.max(0, Math.floor(Number(requestedAmount) || 0));
  }

  function halfScorePenalty(score) {
    // الرصيد السالب ما فيهوش نقاط موجبة تتاخد منه؛ ممنوع يتحول الخصم لمكافأة.
    const positiveScore = Math.max(0, Number(score) || 0);
    return Math.floor(positiveScore / 2);
  }

  function lastGainInGame(player, gameId) {
    if (!player || player.lastGainGameId !== gameId) return 0;
    return Math.max(0, Number(player.lastGain) || 0);
  }

  function ongoingReviewTurnStart(turnStarts) {
    // الكارت يتراجع بعد ما اللاعب يخلص دوره التالي بالكامل.
    return Math.max(0, Math.floor(Number(turnStarts) || 0)) + 2;
  }

  function isOngoingReviewDue(turnStarts, dueAtTurnStart, afterCurrentTurn) {
    const currentStart = Math.max(0, Math.floor(Number(turnStarts) || 0));
    const threshold = currentStart + (afterCurrentTurn ? 1 : 0);
    return Number(dueAtTurnStart) <= threshold;
  }

  return { transferAmount, halfScorePenalty, lastGainInGame, ongoingReviewTurnStart, isOngoingReviewDue };
})();
