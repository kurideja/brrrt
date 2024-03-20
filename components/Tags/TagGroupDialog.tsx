import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAtom, useAtomValue } from 'jotai';
import { nanoid } from 'nanoid';
import React, { useState, type MouseEventHandler } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { useDialogCloseConfirmation } from '../DialogCloseConfirmation/useDialogCloseConfirmation';
import { Badge } from '../ui/badge';
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group';
import { DeleteTag } from './DeleteTag';
import { tagGroupTagsAtomFamily } from './relations';
import {
  atomicTagsAtom,
  tagAtomFamily,
  tagIdsAtom,
  updateTagAtom,
  type GroupTag,
  type Tag,
} from './state';

type Props = {
  children?: React.ReactElement;
  title?: string;
  // for testing storybook
  open?: boolean;
} & (
  | { tag: Tag; onDelete: () => void; onCreated?: never }
  | { tag?: undefined; onCreated?: (id: GroupTag['uuid']) => void; onDelete?: never }
);

export const TagGroupDialog = (props: Props) => {
  const { title, onCreated, onDelete, children, tag, open: initialOpen = false } = props;
  const [_, setTagIds] = useAtom(tagIdsAtom);
  const [_val, updateTag] = useAtom(updateTagAtom);
  const availableTags = useAtomValue(atomicTagsAtom);
  const [open, setOpen] = useState(initialOpen);
  const [uuid, setUuid] = useState(nanoid());
  const [tags, setTags] = useAtom(tagGroupTagsAtomFamily(tag?.uuid || uuid));

  if (tag && tag?.type !== 'group') {
    throw new Error('TagGroupDialog only supports group tags');
  }

  const formSchema = z.object({
    title: z
      .string({
        required_error: 'This is a required field.',
      })
      .min(1)
      .refine(
        (title) => {
          return availableTags
            .filter(({ uuid }) => uuid !== tag?.uuid)
            .map(({ title }) => title?.toLocaleLowerCase())
            .every((existingTitle) => existingTitle !== title);
        },
        {
          message: 'Tag with this title already exists.',
        }
      ),
    tags: z.array(z.string()).min(1, 'At least one tag is required.'),
  });

  type FormValues = z.infer<typeof formSchema>;
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: '',
      tags: tags,
    },
    mode: 'onSubmit',
  });

  const { safeClose } = useDialogCloseConfirmation(form);

  const onSubmit = (data: FormValues) => {
    const { title = '', tags } = data;

    if (tag) {
      updateTag({ ...tag, title, tags });
      setTags(tags);
    } else {
      setUuid(nanoid());
      tagAtomFamily({ type: 'group', uuid, title, tags });
      setTags(tags);
      setTagIds((prev) => [...prev, uuid]);
      onCreated && onCreated(uuid);
    }

    setOpen(false);
    form.reset();
    toast(`Tag group ${title} saved!`);
  };

  const onOpenChange = (isOpen: boolean) => {
    if (isOpen) {
      form.reset(tag ? { ...tag, tags } : undefined);
      form.setFocus('title');
      setOpen(true);
      return;
    }

    safeClose(() => {
      setOpen(false);
      form.reset();
    });
  };

  const onSubmitClick: MouseEventHandler<HTMLButtonElement> = (e) => {
    // Prevents submitting parent dialogs
    e.preventDefault();
    form.handleSubmit(onSubmit)(e);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange} modal>
      <DialogTrigger asChild>
        {children ? (
          React.cloneElement(children, { onClick: () => setOpen(true) })
        ) : (
          <div>
            <Button variant="outline" onClick={() => setOpen(true)}>
              Create a new tag group{' '}
              {title ? <strong className="font-bold">&nbsp;{title}</strong> : ''}
            </Button>
          </div>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{tag ? 'Edit tag group' : 'Create a new tag group'}</DialogTitle>
          <DialogDescription>
            {`When in sidebar mode, currently open URL will be matched against all tags in the group.
            If at least one tag does not match, the whole group doesn't match.`}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form className="space-y-4 flex flex-col">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="Title" autoComplete="off" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-2">
              <FormField
                control={form.control}
                name="tags"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex flex-row gap-2 items-center">
                      <span>Selected tags</span>
                      <Badge variant="secondary">{field.value.length}</Badge>
                      <Button
                        variant="link"
                        size="sm"
                        type="button"
                        className="h-auto text-green-800 px-0"
                        onClick={() => field.onChange([])}>
                        reset
                      </Button>
                    </FormLabel>

                    <FormMessage />

                    <ToggleGroup
                      type="multiple"
                      {...field}
                      onValueChange={(newVal) => {
                        field.onChange(newVal);
                      }}
                      className="justify-start flex-wrap">
                      {availableTags.map((tag) => (
                        <ToggleGroupItem key={tag.uuid} value={tag.uuid} variant="outline">
                          {tag.title}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  Close
                </Button>
              </DialogClose>
              <Button type="submit" onClick={onSubmitClick}>
                Save
              </Button>

              {tag && <DeleteTag uuid={tag.uuid} onConfirm={onDelete} />}
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
