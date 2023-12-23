import { useAtomValue } from 'jotai';

import { Clip } from './Clip';
import { ClipDialog } from './ClipDialog';
import { filteredClipsAtom } from './state';

export const ClipList = () => {
  const clips = useAtomValue(filteredClipsAtom);

  return (
    <div className="flex gap-2 flex-wrap">
      <ClipDialog />

      {clips.length > 0 ? (
        clips.map((clipId) => <Clip key={clipId} uuid={clipId} />)
      ) : (
        <div className="text-3xl text-muted-foreground">No clips match the filter 🤸</div>
      )}
    </div>
  );
};
