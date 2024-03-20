import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useAtom, useAtomValue } from 'jotai';

import { contextHydratedTagFilterAtom, isContexUrlFilterEnabledAtom } from './state';

export const SidePanelLabels = () => {
  const contextTags = useAtomValue(contextHydratedTagFilterAtom);
  const [isContextUrlFilterEnabled, setIsContextUrlFilterEnabled] = useAtom(
    isContexUrlFilterEnabledAtom
  );

  const toggleFilter = () => {
    setIsContextUrlFilterEnabled(({ enabled }) => ({ enabled: !enabled }));
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <Switch
          id="toggle-context-filter"
          checked={isContextUrlFilterEnabled.enabled}
          onCheckedChange={toggleFilter}
        />
        <Label htmlFor="toggle-context-filter">Enable URL-based filtering</Label>
      </div>
      <div className="flex-grow-0 flex flex-row gap-1 items-center flex-wrap">
        {contextTags.length === 0 && (
          <span className="flex-grow-0 text-muted-foreground">
            Currently open URL has no specific filters
          </span>
        )}
        {contextTags.map((tag) => (
          <Badge
            key={tag.uuid}
            variant={isContextUrlFilterEnabled.enabled ? 'default' : 'secondary'}>
            {tag.title}
          </Badge>
        ))}
      </div>
    </>
  );
};
