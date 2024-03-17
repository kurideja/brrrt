import { SidebarDivider } from '@/components/Sidebar/SidebarDivider';
import { Badge } from '@/components/ui/badge';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useAtom, useAtomValue } from 'jotai';
import { RESET } from 'jotai/utils';
import { Filter, FilterX, Plus, Tag, Tags } from 'lucide-react';
import React from 'react';

import { Button } from '../../ui/button';
import { atomicTagsAtom, groupTagsAtom, toggledTagFilterAtom } from '../state';
import { TagDialog } from '../TagDialog';
import { TagGroupDialog } from '../TagGroupDialog';
import { TagEditor } from './TagEditor';

export const TagsSidebar = () => {
  const [toggledTagFilter, setToggledTagFilter] = useAtom(toggledTagFilterAtom);

  const groupTags = useAtomValue(groupTagsAtom);
  const atomicTags = useAtomValue(atomicTagsAtom);

  const handleReset = () => {
    setToggledTagFilter(RESET);
  };

  return (
    <>
      <SidebarDivider icon={Filter} title={'Filter'} />

      <Button
        onClick={handleReset}
        variant="secondary"
        className="flex gap-2 items-center justify-between w-full">
        <FilterX />
        Reset filter
        <Badge variant={toggledTagFilter.length > 0 ? 'destructive' : 'outline'}>
          {toggledTagFilter.length}
        </Badge>
      </Button>

      <div className="flex flex-col">
        <ToggleGroup
          type="multiple"
          variant="outline"
          value={toggledTagFilter}
          onValueChange={(newVal) => {
            setToggledTagFilter(newVal);
          }}
          className="justify-start flex-wrap flex flex-col flex-1">
          <SidebarDivider icon={Tags} title={'Tag groups'} />

          <TagGroupDialog>
            {atomicTags.length > 0 ? (
              <Button size="sm" variant="secondary" type="button" className="w-full mb-2">
                <Plus /> Add tag group
              </Button>
            ) : (
              <span className="text-muted-foreground">👇 Create at least one tag</span>
            )}
          </TagGroupDialog>

          {groupTags.map((tag) => (
            <React.Fragment key={tag.uuid}>
              <div className="flex flex-1 w-full">
                <ToggleGroupItem value={tag.uuid} variant="outline" className="flex-1">
                  {tag.title}
                </ToggleGroupItem>

                <TagEditor key={tag.uuid} tag={tag} />
              </div>
            </React.Fragment>
          ))}

          <SidebarDivider icon={Tag} title={'Tags'} />

          <TagDialog>
            <Button size="sm" variant="secondary" type="button" className="w-full mb-2">
              <Plus /> Add tag
            </Button>
          </TagDialog>

          {atomicTags.map((tag) => (
            <React.Fragment key={tag.uuid}>
              <div className="flex flex-1 w-full">
                <ToggleGroupItem value={tag.uuid} variant="outline" className="flex-1">
                  {tag.title}
                </ToggleGroupItem>

                <TagEditor key={tag.uuid} tag={tag} />
              </div>
            </React.Fragment>
          ))}
        </ToggleGroup>
      </div>
    </>
  );
};
