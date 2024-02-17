import { Clipboard } from '../Clips/Clipboard';
import { Notes } from '../Notes/Notes';
import { SidePanelLabels } from '../Tags/SidePanelLabels';

export const SidePanelLayout = () => {
  return (
    <main className="flex flex-col space-y-2 p-2">
      <SidePanelLabels />

      <Clipboard />

      <div className="max-w-[100vw]">
        <Notes />
      </div>
    </main>
  );
};
