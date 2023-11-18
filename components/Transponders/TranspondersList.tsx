import { useAtom } from 'jotai';

import { transpondersAtom } from './state';
import { Transponder } from './Transponder';
import { TransponderDialog } from './TransponderDialog';

export const TranspondersList = () => {
  const [transponders] = useAtom(transpondersAtom);
  return (
    <div className="flex gap-2 flex-wrap">
      <TransponderDialog />
      {transponders.map((transponderAtom) => (
        <Transponder key={`${transponderAtom}`} transponderAtom={transponderAtom} />
      ))}
    </div>
  );
};
