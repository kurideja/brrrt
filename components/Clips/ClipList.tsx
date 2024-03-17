import { useAtomValue } from 'jotai';
import { Plus } from 'lucide-react';

import { globalStore, isSidePanelAtom } from '../state';
import { globalTagFilterAtom } from '../Tags/state';
import { Button } from '../ui/button';
import { Clip } from './Clip';
import { ClipDialog } from './ClipDialog';
import { filteredClipsAtom } from './state';

export const ClipList = () => {
  const clips = useAtomValue(filteredClipsAtom);
  const filters = useAtomValue(globalTagFilterAtom);
  const isSidePanel = useAtomValue(isSidePanelAtom, { store: globalStore });

  const hideClipsButton = clips.length === 0 && filters.length === 0;

  return (
    <div className="flex gap-2 flex-wrap items-center">
      {!hideClipsButton && !isSidePanel && (
        <ClipDialog>
          <Button variant="outline" className="px-2 border-none outline-border outline-dashed">
            <Plus /> Add clip
          </Button>
        </ClipDialog>
      )}

      {clips.length > 0 && clips.map((clipId) => <Clip key={clipId} uuid={clipId} />)}

      {clips.length === 0 && filters.length > 0 && (
        <span className="text-xl text-muted-foreground">No clips match the filter 🤸</span>
      )}

      {clips.length === 0 && filters.length === 0 && (
        <>
          <div className="text-xl text-muted-foreground">
            Save handy values and snippets. Copy them to your clipboard with a single click.
          </div>
          <ClipDialog>
            <Button variant="default">Add now</Button>
          </ClipDialog>
        </>
      )}
    </div>
  );
};
