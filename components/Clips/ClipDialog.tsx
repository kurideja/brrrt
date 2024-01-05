import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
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
import { z } from 'zod';

import { LabelSelector } from '../Labels/LabelSelector';
import { clipLabelsAtomFamily } from '../Labels/relations';
import { globalLabelFilterAtom } from '../Labels/state';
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
import { useToast } from '../ui/use-toast';
import { DeleteClip } from './DeleteClip';
import { clipAtomFamily, clipsAtom, type IClip } from './state';

const formSchema = z.object({
  label: z.string(),
  value: z
    .string({
      required_error: 'required',
    })
    .min(1, '☝🏻 missing something here?'),
  labels: z.array(z.string()),
  asLink: z.boolean(),
  newTab: z.boolean(),
});

type FormValues = z.infer<typeof formSchema>;

type Props = { children?: React.ReactElement } & (
  | { clipId: IClip['uuid']; onDelete: () => void }
  | { clipId?: never; onDelete?: never }
);

export const ClipDialog = (props: Props) => {
  const { children, clipId, onDelete } = props;
  const [labelIds, setLabelIds] = useState<string[]>([]);
  const [clips, setClips] = useAtom(clipsAtom);
  const [uuid, setUuid] = useState(nanoid());
  const filterLabels = useAtomValue(globalLabelFilterAtom);
  const [labels, setLabels] = useAtom(clipLabelsAtomFamily(clipId || uuid));
  const [clip, setClip] = useAtom(clipAtomFamily({ uuid: clipId || uuid } as IClip));
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const isCreatingLabelInFilteredContext = !clip && filterLabels.length > 0;

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      label: '',
      value: '',
      labels: [],
      asLink: false,
      newTab: true,
    },
    mode: 'all',
  });

  const initialLabels = isCreatingLabelInFilteredContext ? filterLabels : labels;

  useEffect(() => {
    if (isCreatingLabelInFilteredContext) {
      setLabelIds(initialLabels);
    }
  }, [initialLabels, isCreatingLabelInFilteredContext]);

  const { asLink } = form.watch();

  const {
    formState: { isValid },
  } = form;

  useEffect(() => {
    if (!clip) {
      return;
    }

    form.reset({ ...clip, labels });
    setLabelIds(labels);

    return () => {
      form.reset();
      setLabelIds([]);
    };
  }, [clip, form, labels]);

  const onSubmit = (data: FormValues) => {
    if (clip) {
      setClip({ ...clip, ...data });
      setLabels(labelIds);
    } else {
      clipAtomFamily({ ...data, label: data.label || data.value, uuid });
      setLabels(labelIds);
      setClips([...clips, uuid]);
      // Reset uuid for another new clip
      setUuid(nanoid());
    }
    toast({
      title: `Clip ${data.label || data.value} saved!`,
    });

    setOpen(false);
    form.reset();
  };

  const onOpenChange = (isOpen: boolean) => {
    if (!isOpen) {
      form.reset();
    }
    setOpen(isOpen);
  };

  const onTriggerClick = async () => {
    if (!clip) {
      const clipboardData = await navigator.clipboard.readText();
      form.setValue('value', clipboardData);
      form.trigger('label');
    }

    setOpen(true);
  };

  const onLabelSelection = useCallback((labelIds: string[]) => {
    setLabelIds(labelIds);
  }, []);

  const handleDeleteClip = () => {
    setOpen(false);
    form.reset();
    clip && onDelete();
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <div>
          <DialogTrigger asChild>
            {children ? (
              React.cloneElement(children, { onClick: onTriggerClick })
            ) : (
              <Button
                variant="outline"
                className="px-2 border-none outline-border outline-dashed"
                onClick={onTriggerClick}>
                <Plus />
              </Button>
            )}
          </DialogTrigger>
        </div>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{clip ? 'Edit clip' : 'Create a new clip'}</DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <FormField
                control={form.control}
                name="label"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Label</FormLabel>
                    <FormControl>
                      <Input placeholder="Label" autoComplete="off" {...field} autoFocus />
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

              <LabelSelector onChange={onLabelSelection} initialValue={initialLabels} />

              <div className="flex justify-between space-x-2">
                <Button type="submit" disabled={!isValid}>
                  {clip ? 'Save clip' : 'Save'}
                </Button>

                {clip && <DeleteClip uuid={uuid} onConfirm={handleDeleteClip}></DeleteClip>}
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </>
  );
};
