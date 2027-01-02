// The title and the buttons at the top of a library panel.
import { IconButton } from '../components/IconButton.tsx';
import { BackIcon, CloseIcon } from '../components/icons.tsx';

export function PanelHead(props: {
  title: string;
  onClose(): void;
  onBack?: (() => void) | undefined;
}) {
  return (
    <div className="library-head">
      {props.onBack && (
        <IconButton label="cast.back" small onClick={props.onBack}>
          <BackIcon />
        </IconButton>
      )}
      <h2>{props.title}</h2>
      <IconButton label="close" small onClick={props.onClose}>
        <CloseIcon />
      </IconButton>
    </div>
  );
}
