import { Clipboard } from '../Clips/Clipboard';
import { Notes } from '../Notes/Notes';

export const SidePanelLayout = () => {
  return (
    <main>
      <Clipboard />

      <div className="m-2 max-w-[100vw]">
        <Notes />
      </div>
    </main>
  );
};
