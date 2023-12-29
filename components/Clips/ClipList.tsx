import { useAtomValue } from 'jotai';

import { globalLabelFilterAtom } from '../Labels/state';
import { Clip } from './Clip';
import { ClipDialog } from './ClipDialog';
import { filteredClipsAtom } from './state';

export const ClipList = () => {
  const clips = useAtomValue(filteredClipsAtom);
  const filters = useAtomValue(globalLabelFilterAtom);

  return (
    <div className="flex gap-2 flex-wrap items-center">
      <ClipDialog />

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
