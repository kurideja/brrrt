import { useAtom } from 'jotai';

import { Clip } from './Clip';
import { ClipDialog } from './ClipDialog';
import { clipsAtom } from './state';

export const ClipList = () => {
  const [clips] = useAtom(clipsAtom);
  return (
    <div className="flex gap-2 flex-wrap">
      <ClipDialog />
      {clips.map((clipAtom) => (
        <Clip key={`${clipAtom}`} clipAtom={clipAtom} />
      ))}
    </div>
  );
};
