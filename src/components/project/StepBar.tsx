import { Pause, Play } from 'lucide-react';
import '@/styles/steps.css';

interface StepBarProps {
  names: readonly string[];
  step: number;
  running: boolean;
  /** The step that is showing has a full bar without being timed. */
  full: boolean;
  /** The part of a bar that fills. Whoever shows the steps moves it. */
  bar: (i: number, el: HTMLElement | null) => void;
  onStep: (i: number) => void;
  onRun: () => void;
}

/** A bar for every step, and one button that holds them. */
export const StepBar = ({ names, step, running, full, bar, onStep, onRun }: StepBarProps) => (
  <ol className="steps" style={{ '--steps': names.length } as React.CSSProperties}>
    {names.map((name, i) => (
      <li key={name}>
        <button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => onStep(i)}>
          <span className="step-bar"><i ref={el => bar(i, el)} data-full={i < step || (i === step && full) || undefined} /></span>
          {name}
        </button>
      </li>
    ))}
    <li className="step-run">
      <button type="button" onClick={onRun} aria-label={running ? 'Pause the steps' : 'Play the steps'}>
        {running ? <Pause className="h-[18px] w-[18px]" aria-hidden="true" /> : <Play className="h-[18px] w-[18px]" aria-hidden="true" />}
      </button>
    </li>
  </ol>
);
