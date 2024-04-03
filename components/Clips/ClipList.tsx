import { useAtomValue } from 'jotai';
import { Plus } from 'lucide-react';

import { globalTagFilterAtom } from '../Tags/state';
import { Button } from '../ui/button';
import { Clip } from './Clip';
import { ClipDialog } from './ClipDialog';
import { filteredClipsAtom, isTransparentClipAtom } from './state';

export const ClipList = () => {
  const clips = useAtomValue(filteredClipsAtom);
  const filters = useAtomValue(globalTagFilterAtom);
  const isTransparencyMode = useAtomValue(isTransparentClipAtom);

  const hideClipsButton = clips.length === 0 && filters.length === 0;

  return (
    <div className="flex gap-2 flex-wrap items-center">
      {!hideClipsButton && (
        <ClipDialog>
          <Button variant="outline" className="px-2 border-none outline-border outline-dashed">
            <Plus /> Add clip
          </Button>
        </ClipDialog>
      )}

      {clips.length > 0 &&
        clips.map((clipId) => (
          <Clip key={clipId} uuid={clipId} showContents={isTransparencyMode} />
        ))}

      {clips.length === 0 && filters.length > 0 && (
        <span className="text-xl text-muted-foreground">No clips match the filter 🤸</span>
      )}

      {clips.length === 0 && filters.length === 0 && (
        <>
          <ClipDialog>
            <Button variant="default">Add the first clip</Button>
          </ClipDialog>
        </>
      )}
    </div>
  );
};
