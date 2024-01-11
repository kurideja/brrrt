import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useAtom, useAtomValue } from 'jotai';

import { contextHydratedLabelFilterAtom, isContexUrlFilterEnabledAtom } from './state';

export const SidePanelLabels = () => {
  const contextLabels = useAtomValue(contextHydratedLabelFilterAtom);
  const [isContexUrlFilterEnabled, setIsContexUrlFilterEnabled] = useAtom(
    isContexUrlFilterEnabledAtom
  );

  const toggleFilter = () => {
    setIsContexUrlFilterEnabled(({ enabled }) => ({ enabled: !enabled }));
  };

  return (
    <div className="flex-grow-0 flex flex-row space-x-2 items-center">
      <Switch
        id="toggle-context-filter"
        checked={isContexUrlFilterEnabled.enabled}
        onCheckedChange={toggleFilter}
      />
      <Label htmlFor="toggle-context-filter">Use URL context filters</Label>
      {contextLabels.length === 0 && (
        <span className="flex-grow-0 text-muted-foreground">
          Currently open URL has no specific filters
        </span>
      )}
      {contextLabels.map((label) => (
        <Badge
          key={label.uuid}
          variant={isContexUrlFilterEnabled.enabled ? 'default' : 'secondary'}>
          {label.title}
        </Badge>
      ))}
    </div>
  );
};
