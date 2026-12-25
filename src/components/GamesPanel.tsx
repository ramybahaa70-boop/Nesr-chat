import React, { useEffect, useState } from 'react';
import { ArrowRight, RotateCcw, X, Check, Clock } from 'lucide-react';
import { EMOJI_PUZZLES, HOT_TAKES, WYR_PROMPTS } from '../shared/prompts';
import type { GameType, GameView, Lang } from '../shared/types';
import { GAMES_META, t } from '../i18n/copy';
import { GameIcon } from './GameIcon';

interface GamesPanelProps {
  lang: Lang;
  activeGame: GameView | null;
  partnerName: string;
  myId: string;
  enabledGames?: GameType[];
  onStartGame: (gameType: GameType, payload?: Record<string, unknown>) => void;
  onAction: (action: string, payload?: Record<string, unknown>) => void;
  onCloseGame: () => void;
  onClosePanel: () => void;
}

export const GamesPanel: React.FC<GamesPanelProps> = ({
  lang,
  activeGame,
  partnerName,
  myId,
  enabledGames,
  onStartGame,
  onAction,
  onCloseGame,
  onClosePanel,
}) => {
  const [tlLines, setTlLines] = useState<[string, string, string]>(['', '', '']);
  const [tlLieIdx, setTlLieIdx] = useState<number>(2);
  const [emojiGuess, setEmojiGuess] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());

  useEffect(() => {
    if (activeGame?.type === 'emoji' && activeGame.phase === 'guessing') {
      const interval = setInterval(() => setNowMs(Date.now()), 500);
      return () => clearInterval(interval);
    }
    return undefined;
  }, [activeGame]);

  useEffect(() => {
    if (activeGame?.type === 'truthlie' && activeGame.phase === 'writing') {
      setTlLines(['', '', '']);
      setTlLieIdx(2);
    }
    if (activeGame?.type === 'emoji' && activeGame.phase === 'guessing') {
      setEmojiGuess('');
    }
  }, [activeGame?.type, activeGame && 'phase' in activeGame ? activeGame.phase : '']);

  const currentMeta = activeGame ? GAMES_META.find((g) => g.id === activeGame.type) : null;

  const renderScores = (me: number, partner: number) => (
    <div className="flex items-center justify-between text-xs text-[#566376] dark:text-[#9AA7BA] tabular-nums py-2 border-b border-[#DFE3EA] dark:border-[#222E40] mb-3">
      <span>
        {t(lang, 'أنت', 'You')}: <strong className="text-[#0F1724] dark:text-[#F2F4F7]">{me}</strong>
      </span>
      <span aria-hidden="true">·</span>
      <span className="truncate max-w-[140px]">
        {partnerName}: <strong className="text-[#0F1724] dark:text-[#F2F4F7]">{partner}</strong>
      </span>
    </div>
  );

  const renderGameBody = () => {
    if (!activeGame) return null;

    if (activeGame.type === 'ttt') {
      const isMyTurn = activeGame.winner === null && activeGame.turn === activeGame.mySymbol;
      const myMark = activeGame.mySymbol === 0 ? 'X' : 'O';
      const statusText =
        activeGame.winner === 'draw'
          ? t(lang, 'تعادل!', 'It’s a draw!')
          : activeGame.winner !== null
            ? activeGame.winner === activeGame.mySymbol
              ? t(lang, 'فزت بالجولة!', 'You won this round!')
              : t(lang, `فاز ${partnerName}!`, `${partnerName} won!`)
            : isMyTurn
              ? t(lang, `دورك (${myMark})`, `Your turn (${myMark})`)
              : t(lang, `دور ${partnerName}`, `${partnerName}’s turn`);

      return (
        <div>
          {renderScores(activeGame.scores.me, activeGame.scores.partner)}
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-[#0F1724] dark:text-[#F2F4F7]">{statusText}</span>
            <button
              type="button"
              onClick={() => onStartGame('ttt')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] text-[#0F1724] dark:text-[#F2F4F7] hover:bg-[#DDD6C8] dark:hover:bg-[#2A3649] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t(lang, 'جولة جديدة', 'Rematch')}
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 max-w-[264px] mx-auto">
            {activeGame.board.map((cell, idx) => {
              const isWin = activeGame.winningLine?.includes(idx) ?? false;
              const disabled = cell !== null || !isMyTurn;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={disabled}
                  onClick={() => onAction('move', { index: idx })}
                  className={`aspect-square rounded-xl text-3xl font-bold flex items-center justify-center transition-colors border cursor-pointer disabled:cursor-default ${
                    isWin
                      ? 'bg-[#E6AD3A] border-[#D49A28] text-[#0B1018]'
                      : 'bg-white dark:bg-[#121A26] border-[#DFE3EA] dark:border-[#222E40] hover:bg-[#EFEAE0] dark:hover:bg-[#1E2838]'
                  }`}
                  aria-label={`Cell ${idx + 1}`}
                >
                  {cell === 0 && (
                    <span className="text-[#0F1724] dark:text-[#F2F4F7] font-brand">X</span>
                  )}
                  {cell === 1 && (
                    <span className={isWin ? 'text-[#0B1018] font-brand' : 'text-[#C8941F] font-brand'}>O</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (activeGame.type === 'connect4') {
      const isMyTurn = activeGame.winner === null && activeGame.turn === activeGame.mySlot;
      const statusText =
        activeGame.winner === 'draw'
          ? t(lang, 'تعادل!', 'Draw!')
          : activeGame.winner !== null
            ? activeGame.winner === activeGame.mySlot
              ? t(lang, 'فزت بالجولة!', 'You won!')
              : t(lang, `فاز ${partnerName}!`, `${partnerName} won!`)
            : isMyTurn
              ? t(lang, 'دورك — اختر عموداً', 'Your turn — drop a disc')
              : t(lang, `دور ${partnerName}`, `${partnerName}’s turn`);

      return (
        <div>
          {renderScores(activeGame.scores.me, activeGame.scores.partner)}
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-[#0F1724] dark:text-[#F2F4F7]">{statusText}</span>
            <button
              type="button"
              onClick={() => onStartGame('connect4')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] text-[#0F1724] dark:text-[#F2F4F7] hover:bg-[#DDD6C8] dark:hover:bg-[#2A3649] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t(lang, 'جولة جديدة', 'Rematch')}
            </button>
          </div>
          <div className="flex items-center justify-center gap-1.5 mb-2 text-xs text-[#566376] dark:text-[#9AA7BA]">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0B1018] dark:bg-[#F2F4F7] inline-block" />
              {activeGame.mySlot === 0 ? t(lang, 'أنت', 'You') : partnerName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E6AD3A] inline-block" />
              {activeGame.mySlot === 1 ? t(lang, 'أنت', 'You') : partnerName}
            </span>
          </div>
          <div className="bg-[#DDD5C7] dark:bg-[#1E2838] p-2 rounded-2xl max-w-[330px] mx-auto" dir="ltr">
            <div className="grid grid-cols-7 gap-1.5 mb-1.5">
              {Array.from({ length: activeGame.cols }).map((_, col) => {
                const full = activeGame.board[col] !== null;
                return (
                  <button
                    key={col}
                    type="button"
                    disabled={!isMyTurn || full}
                    onClick={() => onAction('drop', { col })}
                    className="h-7 rounded-md text-xs font-semibold tabular-nums bg-white dark:bg-[#121A26] text-[#0F1724] dark:text-[#F2F4F7] hover:bg-[#E6AD3A] hover:text-[#0B1018] disabled:opacity-35 disabled:cursor-default transition-colors cursor-pointer"
                  >
                    ↓
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {activeGame.board.map((cell, idx) => {
                const isWin = activeGame.winningCells?.includes(idx) ?? false;
                const isLast = activeGame.lastMove === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!isMyTurn}
                    onClick={() => onAction('drop', { col: idx % activeGame.cols })}
                    aria-label={`Column ${(idx % activeGame.cols) + 1}`}
                    className={`aspect-square rounded-full transition-transform cursor-pointer disabled:cursor-default ${
                      cell === null
                        ? 'bg-[#F2F4F7] dark:bg-[#191410]'
                        : cell === 0
                          ? 'bg-[#0B1018] dark:bg-[#F2F4F7]'
                          : 'bg-[#E6AD3A]'
                    } ${isWin ? 'ring-2 ring-offset-1 ring-[#D49A28] scale-105' : isLast ? 'ring-2 ring-[#0B1018]/30 dark:ring-[#F2F4F7]/40' : ''}`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (activeGame.type === 'gomoku') {
      const isMyTurn = activeGame.winner === null && activeGame.turn === activeGame.mySlot;
      const statusText =
        activeGame.winner === 'draw'
          ? t(lang, 'تعادل!', 'Draw!')
          : activeGame.winner !== null
            ? activeGame.winner === activeGame.mySlot
              ? t(lang, 'فزت بخمسة متتالية!', 'Five in a row — you win!')
              : t(lang, `فاز ${partnerName}!`, `${partnerName} won!`)
            : isMyTurn
              ? t(lang, 'دورك — ضع حجراً', 'Your turn — place a stone')
              : t(lang, `دور ${partnerName}`, `${partnerName}’s turn`);

      return (
        <div>
          {renderScores(activeGame.scores.me, activeGame.scores.partner)}
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-[#0F1724] dark:text-[#F2F4F7]">{statusText}</span>
            <button
              type="button"
              onClick={() => onStartGame('gomoku')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] text-[#0F1724] dark:text-[#F2F4F7] hover:bg-[#DDD6C8] dark:hover:bg-[#2A3649] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t(lang, 'جولة جديدة', 'Rematch')}
            </button>
          </div>
          <div className="bg-[#E8DEC8] dark:bg-[#1E2838] p-1.5 rounded-xl max-w-[330px] mx-auto" dir="ltr">
            <div
              className="grid gap-px bg-[#C9BFA9] dark:bg-[#463A2E]"
              style={{ gridTemplateColumns: `repeat(${activeGame.size}, minmax(0, 1fr))` }}
            >
              {activeGame.board.map((cell, idx) => {
                const isWin = activeGame.winningCells?.includes(idx) ?? false;
                const isLast = activeGame.lastMove === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={cell !== null || !isMyTurn}
                    onClick={() => onAction('place', { index: idx })}
                    aria-label={`Intersection ${idx + 1}`}
                    className="aspect-square bg-[#F0E8D6] dark:bg-[#241D17] flex items-center justify-center hover:bg-[#E6AD3A]/30 disabled:cursor-default cursor-pointer"
                  >
                    {cell !== null && (
                      <span
                        className={`w-[74%] h-[74%] rounded-full block ${
                          cell === 0 ? 'bg-[#0B1018] dark:bg-[#F2F4F7]' : 'bg-[#E6AD3A] border border-[#C8941F]'
                        } ${isWin ? 'ring-2 ring-[#C8941F]' : isLast ? 'ring-1 ring-[#0B1018]/40 dark:ring-[#F2F4F7]/50' : ''}`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (activeGame.type === 'rps') {
      const options: { id: 'rock' | 'paper' | 'scissors'; ar: string; en: string; sym: string }[] = [
        { id: 'rock', ar: 'حجر', en: 'Rock', sym: '✊' },
        { id: 'paper', ar: 'ورقة', en: 'Paper', sym: '✋' },
        { id: 'scissors', ar: 'مقص', en: 'Scissors', sym: '✌️' },
      ];
      const getOpt = (id: 'rock' | 'paper' | 'scissors' | null) => options.find((o) => o.id === id);

      return (
        <div>
          {renderScores(activeGame.scores.me, activeGame.scores.partner)}
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-semibold text-[#0F1724] dark:text-[#F2F4F7]">
              {activeGame.revealed
                ? activeGame.lastWinner === 'draw'
                  ? t(lang, 'تعادل! نفس الاختيار', 'Draw! Same pick')
                  : activeGame.lastWinner === 'me'
                    ? t(lang, 'فزت بالجولة!', 'You won this round!')
                    : t(lang, `فاز ${partnerName}!`, `${partnerName} won!`)
                : activeGame.myChoice
                  ? t(lang, `تم اختيارك — بانتظار ${partnerName}`, `Locked in — waiting for ${partnerName}`)
                  : t(lang, 'اختر سراً الآن', 'Make your secret pick')}
            </span>
            {activeGame.revealed && (
              <button
                type="button"
                onClick={() => onStartGame('rps')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t(lang, 'جولة أخرى', 'Next Round')}
              </button>
            )}
          </div>

          {!activeGame.revealed ? (
            <div className="grid grid-cols-3 gap-2.5">
              {options.map((opt) => {
                const selected = activeGame.myChoice === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(activeGame.myChoice)}
                    onClick={() => onAction('choose', { choice: opt.id })}
                    className={`py-5 px-2 rounded-xl border flex flex-col items-center gap-2 transition-colors cursor-pointer disabled:cursor-default ${
                      selected
                        ? 'bg-[#E6AD3A] border-[#D49A28] text-[#0B1018]'
                        : 'bg-white dark:bg-[#121A26] border-[#DFE3EA] dark:border-[#222E40] hover:border-[#E6AD3A] text-[#0F1724] dark:text-[#F2F4F7]'
                    }`}
                  >
                    <span className="text-3xl leading-none">{opt.sym}</span>
                    <span className="text-xs font-semibold">{lang === 'ar' ? opt.ar : opt.en}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="p-4 rounded-xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40]">
                <div className="text-xs text-[#566376] dark:text-[#9AA7BA] mb-1">{t(lang, 'اختيارك', 'You')}</div>
                <div className="text-4xl mb-1">{getOpt(activeGame.myChoice)?.sym}</div>
                <div className="text-sm font-semibold">{lang === 'ar' ? getOpt(activeGame.myChoice)?.ar : getOpt(activeGame.myChoice)?.en}</div>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40]">
                <div className="text-xs text-[#566376] dark:text-[#9AA7BA] mb-1 truncate">{partnerName}</div>
                <div className="text-4xl mb-1">{getOpt(activeGame.partnerChoice)?.sym}</div>
                <div className="text-sm font-semibold">{lang === 'ar' ? getOpt(activeGame.partnerChoice)?.ar : getOpt(activeGame.partnerChoice)?.en}</div>
              </div>
            </div>
          )}

          {!activeGame.revealed && activeGame.partnerHasChosen && (
            <p className="text-xs text-[#566376] dark:text-[#9AA7BA] text-center mt-3">
              {t(lang, `${partnerName} اختار بالفعل — حسم اختيارك!`, `${partnerName} already picked — your move!`)}
            </p>
          )}
        </div>
      );
    }

    if (activeGame.type === 'wyr') {
      const prompt = WYR_PROMPTS[activeGame.promptIndex] ?? WYR_PROMPTS[0];
      const matched = activeGame.revealed && activeGame.myVote === activeGame.partnerVote;
      return (
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[#566376] dark:text-[#9AA7BA]">
              {activeGame.revealed
                ? matched
                  ? t(lang, 'متفقان تماماً!', 'Exact match!')
                  : t(lang, 'اختيارات مختلفة!', 'Different picks!')
                : t(lang, 'تصويت سري يُكشف معاً', 'Secret vote, revealed together')}
            </span>
            <button
              type="button"
              onClick={() => onStartGame('wyr')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] text-[#0F1724] dark:text-[#F2F4F7] hover:bg-[#DDD6C8] dark:hover:bg-[#2A3649] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t(lang, 'سؤال آخر', 'Next Prompt')}
            </button>
          </div>
          <div className="space-y-2.5">
            {(['a', 'b'] as const).map((side) => {
              const label = side === 'a' ? (lang === 'ar' ? prompt.aAr : prompt.aEn) : lang === 'ar' ? prompt.bAr : prompt.bEn;
              const isMine = activeGame.myVote === side;
              const isPartner = activeGame.revealed && activeGame.partnerVote === side;
              return (
                <button
                  key={side}
                  type="button"
                  disabled={Boolean(activeGame.myVote)}
                  onClick={() => onAction('vote', { vote: side })}
                  className={`w-full text-start p-4 rounded-xl border transition-colors cursor-pointer disabled:cursor-default ${
                    isMine
                      ? 'bg-[#E6AD3A] border-[#D49A28] text-[#0B1018]'
                      : 'bg-white dark:bg-[#121A26] border-[#DFE3EA] dark:border-[#222E40] hover:border-[#E6AD3A] text-[#0F1724] dark:text-[#F2F4F7]'
                  }`}
                >
                  <div className="text-sm font-semibold leading-snug">{label}</div>
                  {(isMine || isPartner) && (
                    <div className="mt-1.5 text-xs opacity-80 flex items-center gap-2">
                      {isMine && <span>{t(lang, 'اختيارك', 'You')}</span>}
                      {isMine && isPartner && <span aria-hidden="true">·</span>}
                      {isPartner && <span>{partnerName}</span>}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          {!activeGame.revealed && activeGame.myVote && (
            <p className="text-xs text-[#566376] dark:text-[#9AA7BA] text-center mt-3">
              {t(lang, `بانتظار تصويت ${partnerName}…`, `Waiting for ${partnerName} to vote…`)}
            </p>
          )}
          {!activeGame.revealed && !activeGame.myVote && activeGame.partnerHasVoted && (
            <p className="text-xs text-[#566376] dark:text-[#9AA7BA] text-center mt-3">
              {t(lang, `${partnerName} صوّت بالفعل!`, `${partnerName} has already voted!`)}
            </p>
          )}
        </div>
      );
    }

    if (activeGame.type === 'hottake') {
      const prompt = HOT_TAKES[activeGame.promptIndex] ?? HOT_TAKES[0];
      const matched = activeGame.revealed && activeGame.myVote === activeGame.partnerVote;
      return (
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[#566376] dark:text-[#9AA7BA]">
              {activeGame.revealed
                ? matched
                  ? t(lang, 'نفس الرأي!', 'You agree!')
                  : t(lang, 'اختلاف في الرأي!', 'Hot debate!')
                : t(lang, 'صوّت برأيك بصراحة', 'Vote honestly in secret')}
            </span>
            <button
              type="button"
              onClick={() => onStartGame('hottake')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] text-[#0F1724] dark:text-[#F2F4F7] hover:bg-[#DDD6C8] dark:hover:bg-[#2A3649] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t(lang, 'رأي آخر', 'Next Take')}
            </button>
          </div>
          <div className="p-4 rounded-xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] mb-3">
            <p className="text-base font-semibold text-[#0F1724] dark:text-[#F2F4F7] leading-relaxed">
              {lang === 'ar' ? prompt.ar : prompt.en}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {(['agree', 'disagree'] as const).map((side) => {
              const isMine = activeGame.myVote === side;
              const isPartner = activeGame.revealed && activeGame.partnerVote === side;
              return (
                <button
                  key={side}
                  type="button"
                  disabled={Boolean(activeGame.myVote)}
                  onClick={() => onAction('vote', { vote: side })}
                  className={`p-3.5 rounded-xl border text-center transition-colors cursor-pointer disabled:cursor-default ${
                    isMine
                      ? 'bg-[#E6AD3A] border-[#D49A28] text-[#0B1018]'
                      : 'bg-white dark:bg-[#121A26] border-[#DFE3EA] dark:border-[#222E40] hover:border-[#E6AD3A] text-[#0F1724] dark:text-[#F2F4F7]'
                  }`}
                >
                  <div className="text-sm font-semibold">
                    {side === 'agree' ? t(lang, 'موافق', 'Agree') : t(lang, 'غير موافق', 'Disagree')}
                  </div>
                  {(isMine || isPartner) && (
                    <div className="mt-1 text-xs opacity-80">
                      {isMine && isPartner
                        ? t(lang, 'أنت و' + partnerName, `You & ${partnerName}`)
                        : isMine
                          ? t(lang, 'أنت', 'You')
                          : partnerName}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (activeGame.type === 'truthlie') {
      return (
        <div>
          {renderScores(activeGame.scores.me, activeGame.scores.partner)}
          {activeGame.phase === 'writing' && activeGame.isAuthor && (
            <form
              className="space-y-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (tlLines.some((l) => l.trim().length < 2)) return;
                onAction('submit', { statements: tlLines, lieIndex: tlLieIdx });
              }}
            >
              <p className="text-xs text-[#566376] dark:text-[#9AA7BA]">
                {t(lang, 'اكتب حقيقتين وكذبة واحدة ثم حدد أيهن الكذبة:', 'Write two truths and one lie, then select which one is the lie:')}
              </p>
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTlLieIdx(i)}
                    className={`px-2.5 py-2 rounded-lg text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                      tlLieIdx === i
                        ? 'bg-[#0B1018] text-[#F2F4F7] dark:bg-[#E6AD3A] dark:text-[#0B1018]'
                        : 'bg-[#E8E3D9] text-[#6E6257] dark:bg-[#1E2838] dark:text-[#A99D91]'
                    }`}
                  >
                    {tlLieIdx === i ? t(lang, 'كذبة', 'Lie') : t(lang, 'حقيقة', 'Truth')}
                  </button>
                  <input
                    type="text"
                    maxLength={120}
                    required
                    value={tlLines[i]}
                    onChange={(e) => {
                      const next: [string, string, string] = [...tlLines] as [string, string, string];
                      next[i] = e.target.value;
                      setTlLines(next);
                    }}
                    placeholder={t(lang, `الجملة ${i + 1}`, `Statement ${i + 1}`)}
                    className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
                  />
                </div>
              ))}
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl text-sm font-semibold bg-[#E6AD3A] text-[#0B1018] hover:bg-[#D49A28] transition-colors cursor-pointer"
              >
                {t(lang, 'إرسال للتخمين', 'Send for Guessing')}
              </button>
            </form>
          )}

          {activeGame.phase === 'writing' && !activeGame.isAuthor && (
            <div className="py-8 text-center text-sm text-[#566376] dark:text-[#9AA7BA]">
              {t(lang, `يكتب ${partnerName} حقيقتين وكذبة الآن…`, `${partnerName} is writing two truths and a lie…`)}
            </div>
          )}

          {(activeGame.phase === 'guessing' || activeGame.phase === 'revealed') && activeGame.statements && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-[#566376] dark:text-[#9AA7BA]">
                  {activeGame.phase === 'guessing'
                    ? activeGame.isAuthor
                      ? t(lang, `ينتظر أن يخمّن ${partnerName}…`, `Waiting for ${partnerName} to guess…`)
                      : t(lang, 'اضغط على الجملة التي تعتقد أنها الكذبة:', 'Tap the statement you think is the lie:')
                    : activeGame.wasCorrect
                      ? t(lang, 'تم كشف الكذبة بنجاح!', 'The lie was spotted!')
                      : t(lang, 'لم ينجح التخمين هذه المرة!', 'Fooled! Wrong guess!')}
                </span>
                {activeGame.phase === 'revealed' && (
                  <button
                    type="button"
                    onClick={() => onStartGame('truthlie')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#E6AD3A] text-[#0B1018] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {t(lang, 'تبديل الأدوار', 'Swap Roles')}
                  </button>
                )}
              </div>
              {activeGame.statements.map((stmt, idx) => {
                const isLie = activeGame.lieIndex === idx;
                const isGuessed = activeGame.myGuess === idx;
                const canClick = activeGame.phase === 'guessing' && !activeGame.isAuthor;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!canClick}
                    onClick={() => onAction('guess', { index: idx })}
                    className={`w-full text-start p-3.5 rounded-xl border text-sm transition-colors cursor-pointer disabled:cursor-default ${
                      activeGame.phase === 'revealed' && isLie
                        ? 'bg-[#0B1018] text-[#F2F4F7] border-[#0B1018] dark:bg-[#E6AD3A] dark:text-[#0B1018] dark:border-[#E6AD3A]'
                        : isGuessed
                          ? 'bg-[#ECEFF4] dark:bg-[#1A2433] border-[#C8941F]'
                          : 'bg-white dark:bg-[#121A26] border-[#DFE3EA] dark:border-[#222E40] hover:border-[#E6AD3A]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="leading-snug">{stmt}</span>
                      {activeGame.phase === 'revealed' && isLie && (
                        <span className="text-xs font-semibold shrink-0">{t(lang, 'الكذبة', 'Lie')}</span>
                      )}
                      {activeGame.isAuthor && activeGame.phase === 'guessing' && isLie && (
                        <span className="text-xs text-[#C8941F] shrink-0">{t(lang, 'كذبتك', 'Your lie')}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    // Emoji Charades
    const puzzle =
      activeGame.answerIndex !== null ? EMOJI_PUZZLES[activeGame.answerIndex] ?? EMOJI_PUZZLES[0] : null;
    const secondsLeft = Math.max(0, Math.ceil((activeGame.endsAt - nowMs) / 1000));

    return (
      <div>
        {renderScores(activeGame.scores.me, activeGame.scores.partner)}
        <div className="flex items-center justify-between mb-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#566376] dark:text-[#9AA7BA] tabular-nums">
            <Clock className="w-3.5 h-3.5" />
            {activeGame.phase === 'guessing'
              ? `${secondsLeft}s`
              : activeGame.winner === 'guesser'
                ? t(lang, 'إجابة صحيحة!', 'Guessed correctly!')
                : t(lang, 'انتهى الوقت', 'Time up')}
          </span>
          <div className="flex items-center gap-1.5">
            {activeGame.phase === 'guessing' && (
              <button
                type="button"
                onClick={() => onAction('reveal')}
                className="px-2.5 py-1.5 text-xs rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] text-[#0F1724] dark:text-[#F2F4F7] cursor-pointer whitespace-nowrap shrink-0"
              >
                {t(lang, 'إظهار الحل', 'Reveal')}
              </button>
            )}
            <button
              type="button"
              onClick={() => onStartGame('emoji')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#E6AD3A] text-[#0B1018] cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t(lang, 'لغز جديد', 'New Clue')}
            </button>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] text-center mb-3">
          <div className="text-4xl tracking-widest mb-2 leading-relaxed">{activeGame.emojis}</div>
          <p className="text-xs text-[#566376] dark:text-[#9AA7BA]">
            {t(lang, 'تلميح: ', 'Hint: ')}
            {lang === 'ar' ? activeGame.hintAr : activeGame.hintEn}
          </p>
          {puzzle && (activeGame.isClueGiver || activeGame.phase === 'revealed') && (
            <div className="mt-2.5 pt-2.5 border-t border-[#DFE3EA] dark:border-[#222E40] text-sm font-bold text-[#0B1018] dark:text-[#E6AD3A]">
              {lang === 'ar' ? puzzle.answerAr : puzzle.answerEn}
            </div>
          )}
        </div>

        {activeGame.phase === 'guessing' && !activeGame.isClueGiver && (
          <form
            className="flex gap-2 mb-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!emojiGuess.trim()) return;
              onAction('guess', { text: emojiGuess });
              setEmojiGuess('');
            }}
          >
            <input
              type="text"
              value={emojiGuess}
              onChange={(e) => setEmojiGuess(e.target.value)}
              placeholder={t(lang, 'اكتب تخمينك…', 'Type your guess…')}
              className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] focus:outline-none focus:border-[#E6AD3A]"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#0B1018] text-[#F2F4F7] dark:bg-[#E6AD3A] dark:text-[#0B1018] cursor-pointer whitespace-nowrap shrink-0"
            >
              {t(lang, 'تخمين', 'Guess')}
            </button>
          </form>
        )}

        {activeGame.phase === 'guessing' && activeGame.isClueGiver && activeGame.guesses.length === 0 && (
          <div className="mb-2">
            <div className="text-xs text-[#566376] dark:text-[#9AA7BA] mb-1.5">
              {t(lang, 'يمكنك تغيير اللغز قبل أول محاولة:', 'Switch clue before the first guess:')}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {EMOJI_PUZZLES.slice(0, 6).map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onAction('select_puzzle', { puzzleIndex: idx })}
                  className="px-2 py-1 text-base rounded-lg bg-[#ECEFF4] dark:bg-[#1A2433] hover:bg-[#E6AD3A]/40 cursor-pointer"
                  title={lang === 'ar' ? p.answerAr : p.answerEn}
                >
                  {p.emojis.slice(0, 4)}
                </button>
              ))}
            </div>
          </div>
        )}

        {activeGame.guesses.length > 0 && (
          <div className="space-y-1.5 max-h-28 overflow-y-auto ts-scroll">
            {activeGame.guesses.map((g, idx) => (
              <div
                key={idx}
                className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs ${
                  g.correct
                    ? 'bg-[#E6AD3A]/25 text-[#0F1724] dark:text-[#F2F4F7] font-semibold'
                    : 'bg-[#E8E3D9]/60 dark:bg-[#1E2838]/60 text-[#566376] dark:text-[#9AA7BA]'
                }`}
              >
                <span>
                  {g.senderId === myId ? t(lang, 'أنت', 'You') : partnerName}: {g.text}
                </span>
                {g.correct && <Check className="w-3.5 h-3.5" />}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-[#F4F5F7] dark:bg-[#0D131D]">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#DFE3EA] dark:border-[#222E40]">
        <div className="flex items-center gap-2 min-w-0">
          {activeGame && (
            <button
              type="button"
              onClick={onCloseGame}
              className="p-1.5 rounded-lg text-[#566376] dark:text-[#9AA7BA] hover:bg-[#E8E3D9] dark:hover:bg-[#1E2838] transition-colors cursor-pointer"
              aria-label={t(lang, 'كل الألعاب', 'All Games')}
            >
              <ArrowRight className={`w-4 h-4 ${lang === 'en' ? 'rotate-180' : ''}`} />
            </button>
          )}
          <h3 className="text-sm font-bold text-[#0F1724] dark:text-[#F2F4F7] truncate">
            {currentMeta
              ? lang === 'ar'
                ? currentMeta.titleAr
                : currentMeta.titleEn
              : t(lang, 'ألعاب مباشرة (8)', 'Live Mini-Games (8)')}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClosePanel}
          className="p-1.5 rounded-lg text-[#566376] dark:text-[#9AA7BA] hover:bg-[#E8E3D9] dark:hover:bg-[#1E2838] transition-colors cursor-pointer"
          aria-label={t(lang, 'إغلاق', 'Close')}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto ts-scroll p-4">
        {!activeGame ? (
          <div className="grid grid-cols-2 gap-2.5">
            {GAMES_META.filter((g) => !enabledGames || enabledGames.includes(g.id)).map((game) => (
              <button
                key={game.id}
                type="button"
                onClick={() => onStartGame(game.id)}
                className="p-3.5 rounded-xl text-start bg-white dark:bg-[#121A26] border border-[#DFE3EA] dark:border-[#222E40] hover:border-[#E6AD3A] transition-colors cursor-pointer flex flex-col gap-2"
              >
                <GameIcon type={game.id} size={28} className="text-[#0F1724] dark:text-[#F2F4F7]" />
                <div>
                  <div className="text-sm font-semibold text-[#0F1724] dark:text-[#F2F4F7] leading-tight">
                    {lang === 'ar' ? game.titleAr : game.titleEn}
                  </div>
                  <div className="text-xs text-[#566376] dark:text-[#9AA7BA] mt-1 leading-snug line-clamp-2">
                    {lang === 'ar' ? game.descAr : game.descEn}
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : (
          renderGameBody()
        )}
      </div>
    </div>
  );
};
