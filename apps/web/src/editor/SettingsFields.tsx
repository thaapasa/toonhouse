// The settings of a character or a prop: its size, an option for each piece
// setting, and a color preset for each color setting. The cast member dialog shows the settings of a cast member,
// and the properties pane those of an actor, with its overrides marked.
import type { ColorPreset, PartId, PieceSetting } from '@toonhouse/model';
import {
  pickedOption,
  pieceSettings,
  type Settings,
} from '@toonhouse/renderer';
import { colorsSomething } from '@toonhouse/stage';
import type { CSSProperties } from 'react';

import { IconButton } from '../components/IconButton.tsx';
import { ResetIcon } from '../components/icons.tsx';
import { isTextKey, useI18n } from '../i18n/index.tsx';
import { pieceAsset, type RigAsset } from '../library/index.ts';
import { loadedSources, useSources } from '../library/sources.ts';
import type { SettingKey } from './castEdit.ts';
import { NumberField } from './NumberField.tsx';
import { RigPicture } from './RigPicture.tsx';

interface Props {
  asset: RigAsset;
  /** Makes the ids of the pictures of the pieces unique on the page. */
  prefix: string;
  /** The settings with every level applied. */
  settings: Settings;
  /**
   * Whether the actor sets the setting itself. Leave out for a cast member,
   * whose settings have no overrides.
   */
  isOverride?: (key: SettingKey) => boolean;
  /** Whether clearing an override goes back to the cast member or the library. */
  hasMember?: boolean;
  onScale(scale: number, closed: boolean): void;
  onColor(setting: string, preset: string): void;
  onPiece(setting: string, option: string): void;
  onClear?(key: SettingKey): void;
}

/** The colors of a swatch: the colors of the preset, with its pattern as dots. */
function swatchStyle(preset: ColorPreset): CSSProperties {
  const colors = [...new Set(Object.values(preset.colors))].slice(0, 2);
  const [a = '#888', b = a] = colors;
  const pattern = Object.values(preset.patterns ?? {})[0];
  const base = `linear-gradient(135deg, ${a} 50%, ${b} 50%)`;
  return {
    background: pattern
      ? `radial-gradient(circle, ${pattern.color} 22%, transparent 26%) 0 0 / 9px 9px, ${base}`
      : base,
  };
}

/** The parts that the options of a setting change, for their pictures. */
const changedParts = (setting: PieceSetting): PartId[] =>
  setting.options.flatMap((o) => Object.keys(o.parts ?? {}));

export function SettingsFields(props: Props) {
  const { tr } = useI18n();
  const { asset, settings } = props;
  const { rig } = asset;
  // The colors that the picked pieces don't have, such as the band of a hat
  // without one, don't show.
  const picked = pieceAsset(asset, settings.pieces);
  useSources([picked.files]);
  const sources = loadedSources(picked.files);
  const colorSettings = (rig.colorSettings ?? []).filter(
    (setting) =>
      pieceSettings(rig).length === 0 ||
      !sources ||
      picked.rig.kind !== 'jointed' ||
      colorsSomething(setting, picked.rig, sources),
  );
  const text = (key: string, fallback: string) =>
    isTextKey(key) ? tr(key) : fallback;

  /** The mark and the reset button of a setting that the actor sets itself. */
  const override = (key: SettingKey, label: string) =>
    props.isOverride?.(key) && (
      <span className="setting-override">
        <span className="override-badge">{tr('settings.override')}</span>
        <IconButton
          label={
            props.hasMember
              ? 'settings.clearToMember'
              : 'settings.clearToLibrary'
          }
          vars={{ label }}
          small
          onClick={props.onClear && (() => props.onClear!(key))}
        >
          <ResetIcon />
        </IconButton>
      </span>
    );

  const sizeLabel = tr('properties.size');
  return (
    <div className="settings-fields">
      <div className="setting">
        <NumberField
          label={sizeLabel}
          value={settings.scale * 100}
          step={10}
          decimals={1}
          unit="%"
          onChange={(v, closed) => props.onScale(v / 100, closed)}
        />
        {override({ type: 'scale' }, sizeLabel)}
      </div>
      {pieceSettings(rig).map((setting) => {
        const label = text(`pieceSetting.${setting.id}`, setting.id);
        const picked = pickedOption(setting, settings.pieces);
        return (
          <div key={setting.id} className="setting">
            <div className="setting-head">
              <span className="pane-label">{label}</span>
              {override({ type: 'piece', id: setting.id }, label)}
            </div>
            <div className="piece-options" role="group" aria-label={label}>
              {setting.options.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="piece-option"
                  aria-pressed={option === picked}
                  onClick={() => props.onPiece(setting.id, option.id)}
                >
                  <RigPicture
                    asset={asset}
                    colors={settings.colors}
                    pieces={{ ...settings.pieces, [setting.id]: option.id }}
                    focus={changedParts(setting)}
                    prefix={`${props.prefix}-${setting.id}-${option.id}`}
                    className="piece-picture"
                  />
                  {text(`pieceOption.${setting.id}.${option.id}`, option.id)}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      {colorSettings.map((setting) => {
        const label = text(`colorSetting.${setting.id}`, setting.id);
        const picked =
          setting.presets.find((p) => p.id === settings.colors[setting.id]) ??
          setting.presets[0];
        return (
          <div key={setting.id} className="setting">
            <div className="setting-head">
              <span className="pane-label">{label}</span>
              {override({ type: 'color', id: setting.id }, label)}
            </div>
            <div className="swatches" role="group" aria-label={label}>
              {setting.presets.map((preset, i) => {
                const name = tr('settings.preset', { label, n: i + 1 });
                return (
                  <button
                    key={preset.id}
                    type="button"
                    className="swatch"
                    aria-pressed={preset === picked}
                    aria-label={name}
                    title={name}
                    style={swatchStyle(preset)}
                    onClick={() => props.onColor(setting.id, preset.id)}
                  />
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
