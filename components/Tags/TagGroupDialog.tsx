import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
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
import React, { useEffect, useMemo, useState, type MouseEventHandler } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { Badge } from '../ui/badge';
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group';
import { DeleteTag } from './DeleteTag';
import { tagIdsAtom, tagsAtom, TagSchema, updateTagAtom, type Tag } from './state';

type Props = {
  children?: React.ReactElement;
  title?: string;
  // for testing storybook
  open?: boolean;
} & (
  | { tag: Tag; onDelete: () => void; onCreated?: never }
  | { tag?: undefined; onCreated?: (id: Tag['uuid']) => void; onDelete?: never }
);

export const TagGroupDialog = (props: Props) => {
  const { title, onCreated, onDelete, children, tag, open: initialOpen = false } = props;
  const [_, setTagIds] = useAtom(tagIdsAtom);
  const [_val, updateTag] = useAtom(updateTagAtom);
  const tags = useAtomValue(tagsAtom);
  const [open, setOpen] = useState(initialOpen);

  const formSchema = useMemo(
    () =>
      z.object({
        title: z
          .string({
            required_error: 'This is a required field.',
          })
          .min(1)
          .refine(
            (title) => {
              return tags
                .filter(({ uuid }) => uuid !== tag?.uuid)
                .map(({ title }) => title?.toLocaleLowerCase())
                .every((existingTitle) => existingTitle !== title);
            },
            {
              message: 'Tag with this title already exists.',
            }
          ),
        tags: z.array(TagSchema.shape.uuid),
      }),
    [tag, tags]
  );

  type FormValues = z.infer<typeof formSchema>;
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: '',
      tags: [],
    },
    mode: 'onChange',
  });

  const {
    formState: { isValid },
  } = form;

  const onSubmit = (data: FormValues) => {
    // Todo implement relations. Maybe tag interface should be either for group or single tag
    console.log(data);
  };

  useEffect(() => {
    if (tag && !open) {
      form.reset(tag);
    }
  }, [form, tag, open]);

  const onOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);

    if (!tag) {
      form.reset();

      if (title) {
        form.setValue('title', title);
      }
    }
  };

  const onSubmitClick: MouseEventHandler<HTMLButtonElement> = (e) => {
    // Prevents submitting parent dialogs
    e.preventDefault();
    form.handleSubmit(onSubmit)(e);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <div>
        <DialogTrigger asChild>
          {children ? (
            React.cloneElement(children, { onClick: () => setOpen(true) })
          ) : (
            <Button variant="outline" onClick={() => setOpen(true)}>
              Create a new tag group{' '}
              {title ? <strong className="font-bold">&nbsp;{title}</strong> : ''}
            </Button>
          )}
        </DialogTrigger>
      </div>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{tag ? 'Edit tag group' : 'Create a new tag group'}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className="space-y-8 flex flex-col">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="Title" autoComplete="off" {...field} autoFocus />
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
                      <span>Tags</span>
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

                    <ToggleGroup
                      type="multiple"
                      {...field}
                      onValueChange={(newVal) => {
                        field.onChange(newVal);
                      }}
                      className="justify-start">
                      {tags.map((tag) => (
                        <ToggleGroupItem
                          key={tag.uuid}
                          value={tag.uuid}
                          variant="outline"
                          color="qw">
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
              <Button type="submit" onClick={onSubmitClick} disabled={!isValid}>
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
