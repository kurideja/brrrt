import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import { Label } from '@/components/ui/label';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAtom, useAtomValue } from 'jotai';
import { Plus, Sidebar } from 'lucide-react';
import { nanoid } from 'nanoid';
import React, { useEffect, useMemo, useState, type MouseEventHandler } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';

import { DeleteTag } from './DeleteTag';
import { DeleteTagRule } from './DeleteTagRule';
import { TagMatchingRuleSchema, TagRuleBaseSchema } from './schema';
import {
  tagAtomFamily,
  tagIdsAtom,
  tagsAtom,
  updateTagAtom,
  type AtomicTag,
  type Tag,
} from './state';
import { TagRule } from './TagRule';

type Props = {
  children?: React.ReactElement;
  title?: string;
  // for testing storybook
  open?: boolean;
} & (
  | { tag: Tag; onDelete: () => void; onCreated?: never }
  | { tag?: undefined; onCreated?: (id: AtomicTag['uuid']) => void; onDelete?: never }
);

export const TagDialog = (props: Props) => {
  const { title, onCreated, onDelete, children, tag, open: initialOpen = false } = props;
  const [, setTagIds] = useAtom(tagIdsAtom);
  const [, updateTag] = useAtom(updateTagAtom);
  const tags = useAtomValue(tagsAtom);
  const [open, setOpen] = useState(initialOpen);

  if (tag && tag?.type !== 'atomic') {
    throw new Error('TagDialog only supports atomic tags');
  }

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
        rules: z.array(TagMatchingRuleSchema),
      }),
    [tag, tags]
  );

  type FormValues = z.infer<typeof formSchema>;
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: '',
      rules: [],
    },
    mode: 'onSubmit',
  });

  const { fields, append, remove, replace } = useFieldArray({
    control: form.control,
    name: 'rules',
  });

  const onSubmit = (data: FormValues) => {
    const { title = '', rules } = data;

    if (tag) {
      updateTag({ ...tag, title, rules });
    } else {
      const uuid = nanoid();
      tagAtomFamily({ type: 'atomic', uuid, title, rules });
      setTagIds((prev) => [...prev, uuid]);
      onCreated && onCreated(uuid);
    }

    setOpen(false);
    toast(`Tag ${title} saved!`);
  };

  const deleteTagRule = (index: number) => {
    remove(index);
  };

  const addTagRule = () => {
    append(TagRuleBaseSchema.parse({}));
  };

  useEffect(() => {
    if (tag && !open) {
      form.reset(tag);
    }
  }, [form, tag, open, replace]);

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
      <DialogTrigger asChild>
        {children ? (
          children
        ) : (
          <div>
            <Button variant="outline" type="button">
              Create new tag {title ? <strong className="font-bold">&nbsp;{title}</strong> : ''}
            </Button>
          </div>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{tag ? 'Edit tag' : 'Create a new tag'}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className="gap-8 flex flex-col">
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
              <Label>URL matching rules</Label>

              {fields.length === 0 && (
                <Alert>
                  <Sidebar className="h-4 w-4" />
                  <AlertTitle>URLs are detected only when using a side panel extension</AlertTitle>
                  <AlertDescription className="space-y-4">
                    <div>
                      With the <strong className="font-bold">Brrrt</strong> side panel active, items
                      tagged in relation to the current URL receive priority.
                    </div>
                  </AlertDescription>
                </Alert>
              )}
              {fields.map((field, index) => {
                return (
                  <React.Fragment key={field.id}>
                    <div className="flex flex-row gap-1 p-2 bg-slate-100 rounded-md">
                      <div className="flex-1">
                        <TagRule form={form} field={fields[0]} index={index} />
                      </div>
                      <div>
                        <DeleteTagRule
                          key={`delete-${field.id}`}
                          onConfirm={() => deleteTagRule(index)}
                          isEditMode={Boolean(tag)}
                        />
                      </div>
                    </div>
                    {index < fields.length - 1 && (
                      <div className="relative flex py-2 items-center">
                        <div className="flex-grow border-t border-gray-400"></div>
                        <span className="flex-shrink mx-4 text-gray-400">AND</span>
                        <div className="flex-grow border-t border-gray-400"></div>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
              <div className="flex justify-around">
                {fields.length === 0 ? (
                  <Button type="button" onClick={addTagRule}>
                    <Plus /> Add a matching rule
                  </Button>
                ) : (
                  <Button type="button" onClick={addTagRule} variant="secondary">
                    <Plus /> Add another matching rule
                  </Button>
                )}
              </div>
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
