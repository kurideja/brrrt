import { Badge } from '@/components/ui/badge';
import { cx } from 'class-variance-authority';
import { useAtom, useAtomValue } from 'jotai';
import { Edit, Settings } from 'lucide-react';

import { Button } from '../ui/button';
import { LabelDialog } from './LabelDialog';
import {
  deleteLabelAtom,
  globalLabelFilterAtom,
  showLabelsSettingsAtom,
  sortedLabelsAtom,
  type ILabel,
} from './state';

export const LabelsSidebar = () => {
  const [globalLabelFilter, setGlobalLabelFilter] = useAtom(globalLabelFilterAtom);
  const [, deleteLabel] = useAtom(deleteLabelAtom);
  const [showSettings, setShowSettings] = useAtom(showLabelsSettingsAtom);

  const labels = useAtomValue(sortedLabelsAtom);
  const hasFilters = globalLabelFilter.length > 0;

  const toggleLabelFilter = (id: ILabel['uuid']) => {
    if (globalLabelFilter.includes(id)) {
      setGlobalLabelFilter((prev) => prev.filter((x) => x !== id));
    } else {
      setGlobalLabelFilter((prev) => [...prev, id]);
    }
  };

  const handleReset = () => {
    setGlobalLabelFilter([]);
  };

  const toggleSettings = () => {
    setShowSettings((prev) => !prev);
  };

  const onDeleteLabel = (id: ILabel['uuid']) => {
    deleteLabel(id);
  };

  return (
    <>
      <div className="flex justify-between items-center mb-2">
        <h2 className="text-lg font-semibold tracking-tight">Labels</h2>
        <Button
          variant="ghost"
          onClick={toggleSettings}
          className={cx(showSettings && 'bg-slate-100', 'px-2')}>
          <Settings className={cx(showSettings && '-rotate-90', 'transition-transform')} />
        </Button>
      </div>

      <LabelDialog />

      <div className="mt-2 mb-2 flex gap-2 items-center">
        <h3 className="text-sm font-semibold tracking-tight flex-shrink-0">Filter by:</h3>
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
              {showSettings ? (
                <div className="flex gap-2 items-center">
                  <LabelDialog label={label} onDelete={() => deleteLabel(label.uuid)}>
                    <Badge
                      className={cx(
                        'cursor-pointer py-1.5',
                        hasFilters && !globalLabelFilter.includes(label.uuid) && 'opacity-50'
                      )}
                      onClick={() => toggleLabelFilter(label.uuid)}>
                      {label.title}
                      <Edit size={16} className="ml-1" />
                    </Badge>
                  </LabelDialog>
                </div>
              ) : (
                <Badge
                  className={cx(
                    'cursor-pointer py-1.5',
                    hasFilters && !globalLabelFilter.includes(label.uuid) && 'opacity-50',
                    hasFilters &&
                      globalLabelFilter.includes(label.uuid) &&
                      'bg-green-800 hover:bg-green-800/80'
                  )}
                  onClick={() => toggleLabelFilter(label.uuid)}>
                  {label.title}
                </Badge>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div>Here you will see all the labels that can be used for filtering out content</div>
      )}
    </>
  );
};
