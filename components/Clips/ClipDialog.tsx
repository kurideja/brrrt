import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { zodResolver } from '@hookform/resolvers/zod';
import { cx } from 'class-variance-authority';
import { useAtom, useAtomValue } from 'jotai';
import { Plus } from 'lucide-react';
import { nanoid } from 'nanoid';
import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { clipTagsAtomFamily } from '../Tags/relations';
import { globalTagFilterAtom } from '../Tags/state';
import { TagSelector } from '../Tags/TagSelector';
import { Button } from '../ui/button';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { DeleteClip } from './DeleteClip';
import {
  clipAtomFamily,
  clipDialogDefaulValuesAtomFamily,
  clipsAtom,
  updateClipAtom,
  type IClip,
} from './state';

const formSchema = z
  .object({
    title: z.string(),
    value: z
      .string({
        required_error: 'required',
      })
      .min(1, '☝🏻 missing something here?'),
    tags: z.array(z.string()),
    asLink: z.boolean(),
    newTab: z.boolean(),
  })
  .refine(
    ({ value, asLink }) => {
      if (!asLink) {
        return true;
      }

      const isValidUrl = z.string().url().safeParse(value).success;

      return isValidUrl;
    },
    { message: 'Invalid URL', path: ['value'] }
  );

type FormValues = z.infer<typeof formSchema>;

type Props = { children?: React.ReactElement } & (
  | { clipId: IClip['uuid']; onDelete: () => void }
  | { clipId?: never; onDelete?: never }
);

export const ClipDialog = (props: Props) => {
  const { children, clipId, onDelete } = props;
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [clips, setClips] = useAtom(clipsAtom);
  const [uuid, setUuid] = useState(nanoid());
  const filterTags = useAtomValue(globalTagFilterAtom);
  const [tags, setTags] = useAtom(clipTagsAtomFamily(clipId || uuid));
  const [open, setOpen] = useState(false);
  const [, updateClip] = useAtom(updateClipAtom);
  const isEdit = Boolean(clipId);
  const isCreatingClipInFilteredContext = !isEdit && filterTags.length > 0;
  const defaultValues = useAtomValue(clipDialogDefaulValuesAtomFamily(clipId));

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues,
    mode: 'all',
  });

  const initialTags = isCreatingClipInFilteredContext ? filterTags : tags;

  useEffect(() => {
    if (isCreatingClipInFilteredContext) {
      setTagIds(initialTags);
    }
  }, [initialTags, isCreatingClipInFilteredContext]);

  const { asLink } = form.watch();

  useEffect(() => {
    if (open) {
      form.reset(defaultValues);
    }
  }, [defaultValues, form, open]);

  const onSubmit = (data: FormValues) => {
    if (clipId) {
      updateClip({ ...data, uuid: clipId });
      setTags(tagIds);
    } else {
      clipAtomFamily({ ...data, title: data.title || data.value, uuid });
      setTags(tagIds);
      setClips([...clips, uuid]);
      // Reset uuid for another new clip
      setUuid(nanoid());
    }
    toast(`Clip ${data.title || data.value} saved!`);
    setOpen(false);
  };

  const onOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);
  };

  const onTriggerClick = async () => {
    setOpen(true);

    if (isEdit) {
      return;
    }

    const clipboardData = await navigator.clipboard.readText();
    if (clipboardData) {
      form.setValue('value', clipboardData);
      form.trigger('title');
    }
  };

  const onTagSelection = useCallback((ids: string[]) => {
    setTagIds(ids);
  }, []);

  const handleDeleteClip = () => {
    setOpen(false);
    form.reset();
    clipId && onDelete();
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogTrigger asChild>
          {children ? (
            children
          ) : (
            <div>
              <Button
                variant="outline"
                className="px-2 border-none outline-border outline-dashed"
                onClick={onTriggerClick}>
                <Plus />
              </Button>
            </div>
          )}
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{isEdit ? 'Edit clip' : 'Create a new clip'}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input placeholder="Title" autoComplete="off" {...field} autoFocus />
                    </FormControl>
                    <FormDescription>{"So what's so important about this?"}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="value"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Value</FormLabel>
                    <FormControl>
                      <Input placeholder="Value" autoComplete="off" {...field} />
                    </FormControl>
                    <FormDescription>
                      {asLink
                        ? 'Will act as a bookmark unless in transparency mode'
                        : 'Clicking clip will copy value to your clipboard'}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-2">
                <Label>Options</Label>
                <FormField
                  control={form.control}
                  name="asLink"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>Use clip as a bookmark</FormLabel>
                        <FormDescription></FormDescription>
                      </div>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="newTab"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                      <FormControl>
                        <Checkbox
                          disabled={!asLink}
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel className={cx(!asLink && 'cursor-not-allowed opacity-70')}>
                          Open link in a new tab
                        </FormLabel>
                        <FormDescription></FormDescription>
                      </div>
                    </FormItem>
                  )}
                />
              </div>

              <TagSelector onChange={onTagSelection} initialValue={initialTags} />

              <DialogFooter>
                <DialogClose asChild>
                  <Button type="button" variant="secondary">
                    Close
                  </Button>
                </DialogClose>

                <Button type="submit">{isEdit ? 'Save clip' : 'Save'}</Button>

                {isEdit && <DeleteClip uuid={uuid} onConfirm={handleDeleteClip} />}
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
};
