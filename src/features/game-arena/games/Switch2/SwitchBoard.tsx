import { GridPairs } from '../InductiveReasoning/GridPairs';
import { LevelUp } from '../../components/LevelUp';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Maximize, Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import type { AnswerRecord, GameQuestion } from '../../types';
import type { Puzzle, Shape } from './generator';
import './board.css';
import { DeductiveGrid } from '../Deductive/DeductiveGrid';

function Row({ symbols, label }: { symbols: Shape[]; label: string }) {
  return (
    <div className="sw-row" role="img" aria-label={label + ': ' + symbols.join(', ')}>
      {symbols.map((shape) => (
        <div className="sw-tile" key={shape}>
          <svg viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">
            {shape === 'circle' && <circle cx="50" cy="50" r="47" />}
            {shape === 'square' && <rect x="8" y="8" width="84" height="84" />}
            {shape === 'triangle' && <path d="M50 4 99 92H1Z" />}
            {shape === 'plus' && <path d="M32 4H68V32H96V68H68V96H32V68H4V32H32Z" />}
            {shape === 'cross' && <path d="M3 8H36L50 32 64 8H97L69 50 97 92H64L50 68 36 92H3L31 50Z" />}
            {shape === 'percent' && (
              <g stroke="currentColor" fill="none" strokeWidth="13">
                <circle cx="24" cy="26" r="14" />
                <circle cx="76" cy="74" r="14" />
                <path d="M25 91 75 9" />
              </g>
            )}
          </svg>
        </div>
      ))}
    </div>
  );
}

interface Props {
  question: GameQuestion;
  transition: boolean;
  level: number;
  count: number;
  hits: number;
  remaining: number;
  locked: boolean;
  paused: boolean;
  feedback: AnswerRecord | null;
  overall: ReactNode;
  choose: (code: string) => void;
  exit?: () => void;
  togglePause?: () => void;
}

export function SwitchBoard({
  question,
  transition,
  level,
  count,
  hits,
  remaining,
  locked,
  paused,
  feedback,
  overall,
  choose,
  exit,
  togglePause,
}: Props) {
  const deductive = question.gameId === 'deductive';
  const reasoning = question.gameId === 'inductive-reasoning';
  const title = reasoning ? 'Inductive Reasoning' : deductive ? 'Deductive Challenge' : 'Switch 2';
  const { source, first, target } = question.metadata as Puzzle;
  const [sound, setSound] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  useEffect(
    () => () => {
      void audio.current?.close();
    },
    [],
  );
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') setExpanded(false);
    }
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, []);
  function select(code: string) {
    if (locked || paused || remaining <= 0) return;
    choose(code);
    if (sound && window.AudioContext) {
      const ctx = (audio.current ??= new AudioContext());
      const tone = ctx.createOscillator(),
        gain = ctx.createGain();
      tone.frequency.value = code === question.correctAnswer && togglePause ? 780 : 350;
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.17);
      tone.connect(gain).connect(ctx.destination);
      tone.start();
      tone.stop(ctx.currentTime + 0.18);
    }
  }
  return (
    <section className={'sw-shell' + (expanded ? ' sw-expanded' : '')} aria-label={title}>
      {overall}
      <div className={reasoning ? 'sw-game pair-game' : deductive ? 'sw-game ded-game' : 'sw-game'}>
        <header>
          {togglePause && (
            <button disabled={locked} aria-label={paused ? 'Resume' : 'Pause'} onClick={togglePause}>
              {paused ? <Play /> : <Pause />}
            </button>
          )}
          <button aria-label={sound ? 'Mute' : 'Enable sound'} onClick={() => setSound(!sound)}>
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
          <span title={count + ' levels'}>Level {transition ? level + 1 : level}</span>
          <div className="sw-meter">
            <div style={{ width: (100 * remaining) / question.timeLimit + '%' }} />
            <strong>{togglePause ? hits + ' correct' : level + ' / ' + count}</strong>
          </div>
          <span role="timer">00:{String(remaining).padStart(2, '0')}</span>
          <b>{title}</b>
          <button aria-label={expanded ? 'Restore' : 'Expand'} onClick={() => setExpanded(!expanded)}>
            <Maximize />
          </button>
          {exit && (
            <button aria-label="End practice" disabled={locked || paused} onClick={exit}>
              <X />
            </button>
          )}
        </header>
        {reasoning && !transition && (
          <div style={{ display: paused ? 'none' : 'contents' }}>
            <GridPairs key={question.id} question={question} locked={locked} feedback={feedback} select={select} />
          </div>
        )}
        {transition ? <LevelUp level={level + 1} detail={feedback?.isCorrect ? "Great work" : "Next round"} /> : paused ? (
          <button className="sw-resume" onClick={togglePause}>
            ▶ Resume level {level}
          </button>
        ) : reasoning ? null : deductive ? (
          <DeductiveGrid question={question} feedback={feedback} locked={locked} select={select} />
        ) : (
          <div className="sw-field" key={question.id}>
            <Row symbols={source} label="Start" />
            {first && (
              <div className="sw-first" aria-label={'Apply first ' + first}>
                {first}
              </div>
            )}
            <div className="sw-arrow" />
            <div className="sw-row" role="group" aria-label="Choose the missing switch">
              {question.options?.map(({ value }) => (
                <button
                  key={value}
                  disabled={locked}
                  className={
                    feedback?.correctAnswer === value
                      ? 'sw-right'
                      : feedback?.answer === value
                        ? 'sw-wrong'
                        : ''
                  }
                  onClick={() => select(value)}
                >
                  {value}
                </button>
              ))}
            </div>
            <div className="sw-arrow sw-down" />
            <Row symbols={target} label="Target" />
            <div className="sw-message" role="status">
              {feedback &&
                (feedback.isCorrect
                  ? 'Correct!'
                  : (feedback.skipped ? 'Time up' : 'Try again next round') +
                    ' · Answer ' +
                    feedback.correctAnswer)}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
