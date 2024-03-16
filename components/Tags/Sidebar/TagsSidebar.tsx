import { Badge } from '@/components/ui/badge';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { exhaustiveGuard } from '@/utils/exhaustiveGuard';
import { useAtom, useAtomValue } from 'jotai';

import { Button } from '../../ui/button';
import { tagsByTypeAtom, toggledTagFilterAtom, type Tag } from '../state';
import { TagDialog } from '../TagDialog';
import { TagGroupDialog } from '../TagGroupDialog';
import { TagsSidebarItem } from './TagsSidebarItem';

export const TagsSidebar = () => {
  const [toggledTagFilter, setToggledTagFilter] = useAtom(toggledTagFilterAtom);

  const tagsByType = useAtomValue(tagsByTypeAtom);
  const hasFilters = toggledTagFilter.length > 0;

  const handleReset = () => {
    setToggledTagFilter([]);
  };

  const getLabel = (type: Tag['type']) => {
    switch (type) {
      case 'group':
        return 'Groups';
      case 'atomic':
        return 'Atomic';
      default:
        return exhaustiveGuard(type);
    }
  };

  return (
    <>
      <h2 className="text-lg font-semibold tracking-tight mb-2">Tags</h2>

      <TagDialog />

      <TagGroupDialog />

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

      {tagsByType.map(({ type, tags }) => (
        <div key={type} className="flex flex-col">
          <h3 className="text-base font-semibold tracking-tight mb-2">{getLabel(type)}</h3>
          <ToggleGroup
            type="multiple"
            variant="outline"
            value={toggledTagFilter}
            onValueChange={(newVal) => {
              // TODO: handle groups and atomic tags
              setToggledTagFilter(newVal);
            }}
            className="justify-start flex-wrap flex flex-col">
            {tags.map((tag) => (
              <div key={tag.uuid} className="flex flex-1 w-full">
                <ToggleGroupItem value={tag.uuid} variant="outline" className="flex-1">
                  {tag.title}
                </ToggleGroupItem>

                <TagsSidebarItem key={tag.uuid} tag={tag} />
              </div>
            ))}
          </ToggleGroup>
        </div>
      ))}
    </>
  );
};
