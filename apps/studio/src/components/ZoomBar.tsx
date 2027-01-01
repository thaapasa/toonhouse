import { useI18n } from '../i18n/index.tsx';
import {
  DEFAULT_PAN_ZOOM,
  isDefaultPanZoom,
  nextZoom,
  type PanZoom,
  previousZoom,
  zoomPercent,
} from '../panZoom.ts';
import { MinusIcon, PlusIcon } from './icons.tsx';

interface Props {
  panZoom: PanZoom;
  onPanZoom(panZoom: PanZoom): void;
}

/** The buttons that zoom around the middle of the view and reset it. */
export function ZoomBar({ panZoom, onPanZoom }: Props) {
  const { tr } = useI18n();
  const smaller = previousZoom(panZoom.zoom);
  const larger = nextZoom(panZoom.zoom);
  const zoomTo = (zoom: number | undefined) => {
    if (zoom !== undefined) onPanZoom({ ...panZoom, zoom });
  };
  return (
    <div className="toolbar toolbar-right">
      <button
        type="button"
        className="icon"
        aria-label={tr('zoomOut')}
        title={tr('zoomOut')}
        disabled={smaller === undefined}
        onClick={() => zoomTo(smaller)}
      >
        <MinusIcon />
      </button>
      <span className="zoom">{zoomPercent(panZoom.zoom)}%</span>
      <button
        type="button"
        className="icon"
        aria-label={tr('zoomIn')}
        title={tr('zoomIn')}
        disabled={larger === undefined}
        onClick={() => zoomTo(larger)}
      >
        <PlusIcon />
      </button>
      <button
        type="button"
        title={tr('resetViewHint')}
        disabled={isDefaultPanZoom(panZoom)}
        onClick={() => onPanZoom(DEFAULT_PAN_ZOOM)}
      >
        {tr('resetView')}
      </button>
    </div>
  );
}
