import { useAtomValue } from 'jotai';
import { Plus } from 'lucide-react';

import { globalLabelFilterAtom } from '../Labels/state';
import { globalStore, isSidePanelAtom } from '../state';
import { Button } from '../ui/button';
import { Clip } from './Clip';
import { ClipDialog } from './ClipDialog';
import { filteredClipsAtom } from './state';

export const ClipList = () => {
  const clips = useAtomValue(filteredClipsAtom);
  const filters = useAtomValue(globalLabelFilterAtom);
  const isSidePanel = useAtomValue(isSidePanelAtom, { store: globalStore });

  return (
    <div className="flex gap-2 flex-wrap items-center">
      <ClipDialog>
        {isSidePanel ? (
          <Button variant="outline" className="px-2 border-none outline-border outline-dashed">
            <Plus /> Add clip
          </Button>
        ) : undefined}
      </ClipDialog>

      {clips.length > 0 && clips.map((clipId) => <Clip key={clipId} uuid={clipId} />)}

      {clips.length === 0 && filters.length > 0 && (
        <div className="text-xl text-muted-foreground">No clips match the filter 🤸</div>
      )}

      {clips.length === 0 && filters.length === 0 && (
        <div className="text-xl text-muted-foreground">
          Here you will see clipboard values that you add
        </div>
      )}
    </div>
  );
};
