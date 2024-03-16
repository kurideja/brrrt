import { Button } from '@/components/ui/button';
import { useAtom } from 'jotai';
import { Edit } from 'lucide-react';

import { deleteTagAtom, type Tag } from '../state';
import { TagDialog } from '../TagDialog';
import { TagGroupDialog } from '../TagGroupDialog';

interface Props<T extends Tag> {
  tag: T;
}

export const TagsSidebarItem = <T extends Tag>(props: Props<T>) => {
  const { tag } = props;
  const [, deleteTag] = useAtom(deleteTagAtom);

  const Editor = tag.type === 'atomic' ? TagDialog : TagGroupDialog;

  return (
    <Editor tag={tag} onDelete={() => deleteTag(tag.uuid)}>
      <Button variant="ghost" className="px-2">
        <Edit />
      </Button>
    </Editor>
  );
};
