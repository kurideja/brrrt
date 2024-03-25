import { useAtomValue } from 'jotai';

import { Clipboard } from '../Clips/Clipboard';
import { Notes } from '../Notes/Notes';
import { tabUrlAtom } from '../state';
import { SidePanelLabels } from '../Tags/SidePanelLabels';
import { Button } from '../ui/button';

const DevUtils = () => {
  const currentTab = useAtomValue(tabUrlAtom);

  if (process.env.NODE_ENV === 'production') return null;

  return (
    <>
      currentTab: {currentTab}
      <Button onClick={() => window.location.reload()}>Reload</Button>
    </>
  );
};

export const SidePanelLayout = () => {
  return (
    <main className="flex flex-col space-y-2 p-2">
      <DevUtils />
      <SidePanelLabels />
      <Clipboard />
      <div className="max-w-[100vw]">
        <Notes />
      </div>
    </main>
  );
};
