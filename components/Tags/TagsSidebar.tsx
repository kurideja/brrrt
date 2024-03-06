import { Badge } from '@/components/ui/badge';
import { cx } from 'class-variance-authority';
import { useAtom, useAtomValue } from 'jotai';
import { Edit, Settings } from 'lucide-react';

import { Button } from '../ui/button';
import {
  deleteTagAtom,
  showTagSettingsAtom,
  sortedTagsAtom,
  toggledTagFilterAtom,
  type Tag,
} from './state';
import { TagDialog } from './TagDialog';

export const TagsSidebar = () => {
  const [toggledTagFilter, setToggledTagFilter] = useAtom(toggledTagFilterAtom);
  const [, deleteTag] = useAtom(deleteTagAtom);
  const [showSettings, setShowSettings] = useAtom(showTagSettingsAtom);

  const tags = useAtomValue(sortedTagsAtom);
  const hasFilters = toggledTagFilter.length > 0;

  const toggleTagFilter = (id: Tag['uuid']) => {
    if (toggledTagFilter.includes(id)) {
      setToggledTagFilter((prev) => prev.filter((x) => x !== id));
    } else {
      setToggledTagFilter((prev) => [...prev, id]);
    }
  };

  const handleReset = () => {
    setToggledTagFilter([]);
  };

  const toggleSettings = () => {
    setShowSettings((prev) => !prev);
  };

  return (
    <>
      <div className="flex justify-between items-center mb-2">
        <h2 className="text-lg font-semibold tracking-tight">Tags</h2>
        <Button
          variant="ghost"
          onClick={toggleSettings}
          className={cx(showSettings && 'bg-slate-100', 'px-2')}>
          <Settings className={cx(showSettings && '-rotate-90', 'transition-transform')} />
        </Button>
      </div>

      <TagDialog />

      <div className="mt-2 mb-2 flex gap-2 items-center">
        <h3 className="text-sm font-semibold tracking-tight flex-shrink-0">Filter by:</h3>
        <Badge variant="secondary">{toggledTagFilter.length}</Badge>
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

      {tags.length > 0 ? (
        <div className="flex flex-col gap-2">
          {tags.map((tag) => (
            <div key={tag.uuid}>
              {showSettings ? (
                <div className="flex gap-2 items-center">
                  <TagDialog tag={tag} onDelete={() => deleteTag(tag.uuid)}>
                    <Badge
                      className={cx(
                        'cursor-pointer py-1.5',
                        hasFilters && !toggledTagFilter.includes(tag.uuid) && 'opacity-50'
                      )}
                      onClick={() => toggleTagFilter(tag.uuid)}>
                      {tag.title}
                      <Edit size={16} className="ml-1" />
                    </Badge>
                  </TagDialog>
                </div>
              ) : (
                <Badge
                  className={cx(
                    'cursor-pointer py-1.5',
                    hasFilters && !toggledTagFilter.includes(tag.uuid) && 'opacity-50',
                    hasFilters &&
                      toggledTagFilter.includes(tag.uuid) &&
                      'bg-green-800 hover:bg-green-800/80'
                  )}
                  onClick={() => toggleTagFilter(tag.uuid)}>
                  {tag.title}
                </Badge>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="text-muted-foreground">
          Here you will see all the tags that can be used for filtering out content
        </div>
      )}
    </>
  );
};
