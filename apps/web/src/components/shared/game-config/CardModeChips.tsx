'use client';

import { DURAK_DECK_SIZES } from '@boardgame/shared';
import { readBool } from './configHelpers';
import { OptionChip } from './OptionChip';

export function DurakModeChips({
  cfg,
  tournamentMode,
  onPatchConfig,
}: {
  cfg: Record<string, unknown>;
  tournamentMode: boolean;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}): React.JSX.Element {
  const transferable = readBool(cfg, 'transferable');
  const deckSize = cfg.deckSize === 52 ? 52 : 36;
  const teamMode = readBool(cfg, 'teamMode');
  const neighborsOnly = readBool(cfg, 'neighborsOnly');
  const jokers = deckSize === 52 && readBool(cfg, 'jokers');
  const cheatMode = readBool(cfg, 'cheatMode');
  const cheatPenalty = cfg.cheatPenalty === 'take_table' ? 'take_table' : 'return';

  return (
    <div className="flex flex-wrap gap-2">
      <OptionChip active={!transferable} tone="terracotta" label="Підкидний" onClick={() => onPatchConfig({ transferable: false })} />
      <OptionChip active={transferable} label="Перевідний" onClick={() => onPatchConfig({ transferable: true })} />
      {DURAK_DECK_SIZES.map((size) => (
        <OptionChip
          key={size}
          active={deckSize === size}
          tone="terracotta"
          label={size === 36 ? '36 карт' : '52 карти'}
          onClick={() =>
            onPatchConfig(size === 36 ? { deckSize: size, jokers: false } : { deckSize: size })
          }
        />
      ))}
      {!tournamentMode && (
        <>
          <OptionChip active={teamMode} label="2 на 2" onClick={() => onPatchConfig({ teamMode: !teamMode })} />
          <OptionChip active={neighborsOnly} label="Тільки сусіди" onClick={() => onPatchConfig({ neighborsOnly: !neighborsOnly })} />
        </>
      )}
      {deckSize === 52 && (
        <OptionChip active={jokers} label="2 Джокери" onClick={() => onPatchConfig({ jokers: !jokers })} />
      )}
      <OptionChip
        active={cheatMode}
        label="З хитрощами"
        onClick={() => onPatchConfig({ cheatMode: !cheatMode })}
      />
      {cheatMode && (
        <>
          <OptionChip
            active={cheatPenalty === 'return'}
            tone="terracotta"
            label="Повернення карти"
            onClick={() => onPatchConfig({ cheatPenalty: 'return' })}
          />
          <OptionChip
            active={cheatPenalty === 'take_table'}
            tone="terracotta"
            label="Забрати стіл"
            onClick={() => onPatchConfig({ cheatPenalty: 'take_table' })}
          />
        </>
      )}
    </div>
  );
}

export function UnoModeChips({
  cfg,
  onPatchConfig,
}: {
  cfg: Record<string, unknown>;
  onPatchConfig: (nextConfig: Record<string, unknown>) => void;
}): React.JSX.Element {
  const stacking = readBool(cfg, 'stacking', true);
  const sevenZero = readBool(cfg, 'sevenZero');
  const drawUntilPlayable = readBool(cfg, 'drawUntilPlayable');
  const jumpIn = readBool(cfg, 'jumpIn');

  return (
    <div className="flex flex-wrap gap-2">
      <OptionChip active={stacking} label="Складання +2/+4" onClick={() => onPatchConfig({ stacking: !stacking })} />
      <OptionChip active={sevenZero} label="Режим «7–0»" onClick={() => onPatchConfig({ sevenZero: !sevenZero })} />
      <OptionChip active={drawUntilPlayable} label="Тягни до придатної" onClick={() => onPatchConfig({ drawUntilPlayable: !drawUntilPlayable })} />
      <OptionChip active={jumpIn} label="Jump-In" onClick={() => onPatchConfig({ jumpIn: !jumpIn })} />
    </div>
  );
}
