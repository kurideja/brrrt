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
    <div className="flex-grow-0 flex flex-row space-x-2 items-center">
      <Switch
        id="toggle-context-filter"
        checked={isContextUrlFilterEnabled.enabled}
        onCheckedChange={toggleFilter}
      />
      <Label htmlFor="toggle-context-filter">Use URL context filters</Label>
      {contextTags.length === 0 && (
        <span className="flex-grow-0 text-muted-foreground">
          Currently open URL has no specific filters
        </span>
      )}
      {contextTags.map((tag) => (
        <Badge key={tag.uuid} variant={isContextUrlFilterEnabled.enabled ? 'default' : 'secondary'}>
          {tag.title}
        </Badge>
      ))}
    </div>
  );
};
