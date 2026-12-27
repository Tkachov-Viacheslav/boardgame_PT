'use client';

import {
  MATHBLITZ_DIFFICULTIES,
  MATHBLITZ_ROUND_OPTIONS,
  MATHBLITZ_SPRINT_OPTIONS,
  MATHBLITZ_TOPICS,
  type MathBlitzDifficulty,
  type MathBlitzTopic,
} from '@boardgame/shared';
import { Clock } from 'lucide-react';
import { OptionChip } from './OptionChip';

const MATHBLITZ_DIFFICULTY_LABELS: Record<MathBlitzDifficulty, string> = {
  easy: 'Легкий',
  medium: 'Середній',
  hard: 'Складний',
  progressive: 'Прогресивний',
};

const MATHBLITZ_TOPIC_LABELS: Record<MathBlitzTopic, string> = {
  addSub: '+ / −',
  mulDiv: '× / ÷',
  brackets: 'Дужки',
  powersRoots: 'x² / √',
  equations: 'Рівняння ?',
  sequences: 'Послідовності',
  percentages: 'Відсотки %',
  comparison: 'Порівняння (< = >)',
  trueFalse: 'Правда / хиба',
};

function readMathBlitzTopics(value: unknown): MathBlitzTopic[] {
  if (!Array.isArray(value)) return [];
  const valid = new Set<string>(MATHBLITZ_TOPICS);
  return value.filter((item): item is MathBlitzTopic => typeof item === 'string' && valid.has(item));
}

export function MathBlitzModeChips({
  cfg,
  onPatchConfig,
}: {
  cfg: Record<string, unknown>;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}): React.JSX.Element {
  const mode =
    cfg.mode === 'sprint' || cfg.mode === 'endless' ? cfg.mode : 'rounds';
  const difficulty: MathBlitzDifficulty =
    cfg.difficulty === 'easy' ||
    cfg.difficulty === 'hard' ||
    cfg.difficulty === 'progressive'
      ? cfg.difficulty
      : 'medium';
  const totalRounds =
    cfg.totalRounds === 15 || cfg.totalRounds === 20 ? cfg.totalRounds : 10;
  const sprintDurationSec =
    cfg.sprintDurationSec === 45 || cfg.sprintDurationSec === 90
      ? cfg.sprintDurationSec
      : 60;
  const selectedTopics = readMathBlitzTopics(cfg.topics);

  const toggleTopic = (topic: MathBlitzTopic): void => {
    const exists = selectedTopics.includes(topic);
    const next = exists
      ? selectedTopics.filter((item) => item !== topic)
      : [...selectedTopics, topic];
    onPatchConfig({ topics: next });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-textMuted">Режим:</span>
        <OptionChip
          active={mode === 'rounds'}
          tone="terracotta"
          label="Хто перший (раунди)"
          onClick={() => onPatchConfig({ mode: 'rounds' })}
        />
        <OptionChip
          active={mode === 'sprint'}
          label="Спринт на час"
          onClick={() => onPatchConfig({ mode: 'sprint' })}
        />
        <OptionChip
          active={mode === 'endless'}
          label="Безкінечно"
          onClick={() => onPatchConfig({ mode: 'endless' })}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-textMuted">Складність:</span>
        {MATHBLITZ_DIFFICULTIES.map((diff) => (
          <OptionChip
            key={diff}
            active={difficulty === diff}
            tone="terracotta"
            label={MATHBLITZ_DIFFICULTY_LABELS[diff]}
            onClick={() => onPatchConfig({ difficulty: diff })}
          />
        ))}
      </div>

      {mode === 'rounds' ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-textMuted">Раунди:</span>
          {MATHBLITZ_ROUND_OPTIONS.map((count) => (
            <OptionChip
              key={count}
              active={totalRounds === count}
              label={`${count} раундів`}
              onClick={() => onPatchConfig({ totalRounds: count })}
            />
          ))}
        </div>
      ) : mode === 'sprint' ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-textMuted">
            <Clock className="h-3.5 w-3.5" />
            Спринт:
          </span>
          {MATHBLITZ_SPRINT_OPTIONS.map((sec) => (
            <OptionChip
              key={sec}
              active={sprintDurationSec === sec}
              label={`${sec} с`}
              onClick={() => onPatchConfig({ sprintDurationSec: sec })}
            />
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs font-semibold text-textMuted">Операції:</span>
        <OptionChip
          active={selectedTopics.length === 0}
          tone="terracotta"
          label="Авто"
          onClick={() => onPatchConfig({ topics: [] })}
        />
        {MATHBLITZ_TOPICS.map((topic) => (
          <OptionChip
            key={topic}
            active={selectedTopics.includes(topic)}
            label={MATHBLITZ_TOPIC_LABELS[topic]}
            onClick={() => toggleTopic(topic)}
          />
        ))}
      </div>
    </div>
  );
}
