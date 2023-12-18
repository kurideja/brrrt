import { Badge } from '@/components/ui/badge';
import { cx } from 'class-variance-authority';
import { useAtom, useAtomValue } from 'jotai';

import { Button } from '../ui/button';
import { LabelDialog } from './LabelDialog';
import { globalLabelFilterAtom, sortedLabelsAtom } from './state';

export const LabelsSidebar = () => {
  const [globalLabelFilter, setGlobalLabelFilter] = useAtom(globalLabelFilterAtom);
  const labels = useAtomValue(sortedLabelsAtom);
  const hasFilters = globalLabelFilter.length > 0;

  const toggleLabelFilter = (id: string) => {
    if (globalLabelFilter.includes(id)) {
      setGlobalLabelFilter((prev) => prev.filter((x) => x !== id));
    } else {
      setGlobalLabelFilter((prev) => [...prev, id]);
    }
  };

  const handleReset = () => {
    setGlobalLabelFilter([]);
  };

  return (
    <>
      <h2 className="mb-2 text-lg font-semibold tracking-tight">Labels</h2>

      <LabelDialog />

      <div className="mt-2 mb-2 flex gap-2 items-center">
        <h3 className="text-sm font-semibold tracking-tight">Filter by:</h3>
        <Badge variant="secondary">{globalLabelFilter.length}</Badge>
        {hasFilters && (
          <Button
            variant="link"
            size="sm"
            type="button"
            className="h-auto text-green-800"
            onClick={handleReset}>
            reset
          </Button>
        )}
      </div>

      {labels.length > 0 ? (
        <div className="flex flex-col gap-2">
          {labels.map((label) => (
            <div key={label.uuid}>
              <Badge
                className={cx(
                  'cursor-pointer py-1.5',
                  hasFilters && !globalLabelFilter.includes(label.uuid) && 'opacity-50'
                )}
                onClick={() => toggleLabelFilter(label.uuid)}>
                {label.title}
              </Badge>
            </div>
          ))}
        </div>
      ) : (
        <div>Here you will see all the labels that can be used for filtering out content</div>
      )}
    </>
  );
};
