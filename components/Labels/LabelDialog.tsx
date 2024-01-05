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
import { useToast } from '@/components/ui/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAtom, useAtomValue } from 'jotai';
import { Sidebar } from 'lucide-react';
import { nanoid } from 'nanoid';
import React, { useEffect, useMemo, useState, type MouseEventHandler } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';

import { tabUrlAtom } from '../state';
import { DeleteContextUrl } from './DeleteContextUrl';
import { DeleteLabel } from './DeleteLabel';
import { LabelContextUrlSuggestion } from './LabelContextUrlSuggestion';
import { labelAtomFamily, labelIdsAtom, labelsAtom, updateLabelAtom, type ILabel } from './state';

type Props = {
  children?: React.ReactElement;
  title?: string;
} & (
  | { label: ILabel; onDelete: () => void; onCreated?: never }
  | { label?: undefined; onCreated?: (labelId: ILabel['uuid']) => void; onDelete?: never }
);

export const LabelDialog = (props: Props) => {
  const { title, onCreated, onDelete, children, label } = props;
  const tabUrl = useAtomValue(tabUrlAtom);
  const [_, setLabelIds] = useAtom(labelIdsAtom);
  const [_val, updateLabel] = useAtom(updateLabelAtom);
  const labels = useAtomValue(labelsAtom);
  const { toast } = useToast();
  const [open, setOpen] = useState(false);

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
              if (label) {
                return true;
              }

              return labels
                .map(({ title }) => title?.toLocaleLowerCase())
                .every((existingTitle) => existingTitle !== title);
            },
            {
              message: 'Label with this title already exists.',
            }
          ),
        context: z.array(
          z.object({
            host: z.string(),
            port: z.string(),
            pathname: z.string(),
            uuid: z.string(),
          })
        ),
      }),
    [label, labels]
  );

  type FormValues = z.infer<typeof formSchema>;
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: '',
      context: [],
    },
    mode: 'onChange',
  });

  const { fields, append, remove, replace } = useFieldArray({
    control: form.control,
    name: 'context',
  });

  const {
    formState: { isValid },
    setValue,
  } = form;

  const onSubmit = (data: FormValues) => {
    const { title = '', context } = data;

    if (label) {
      updateLabel({ ...label, title, context });
    } else {
      const uuid = nanoid();
      labelAtomFamily({ uuid, title, context });
      setLabelIds((prev) => [...prev, uuid]);
      onCreated && onCreated(uuid);
    }

    setOpen(false);
    toast({
      title: `Label ${title} saved!`,
    });
  };

  const deleteContextUrl = (index: number) => {
    remove(index);
  };

  const addContextUrl = () => {
    append({ host: '', port: '', pathname: '', uuid: nanoid() });
  };

  const addCurrentContextUrl = () => {
    append({ host: '', port: '', pathname: '', uuid: nanoid() });
    const { host, port, pathname } = new URL(tabUrl);
    setValue(`context.${fields.length}.host`, host);
    setValue(`context.${fields.length}.port`, port);
    setValue(`context.${fields.length}.pathname`, pathname);
  };

  useEffect(() => {
    if (label && !open) {
      form.reset(label);
    }
  }, [form, label, open, replace]);

  const onOpenChange = (isOpen: boolean) => {
    setOpen(isOpen);

    if (!label) {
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
              Create new label {title ? <strong className="font-bold">&nbsp;{title}</strong> : ''}
            </Button>
          )}
        </DialogTrigger>
      </div>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{label ? 'Edit label' : 'Create a new label'}</DialogTitle>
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
              <Label>Contexts</Label>

              {fields.length > 0 && (
                <div className="hidden md:flex flex-row gap-1 justify-around font-bold">
                  <span>Host</span>
                  <span>Port</span>
                  <span>Pathname</span>
                  <span />
                </div>
              )}
              {fields.length === 0 && (
                <Alert>
                  <Sidebar className="h-4 w-4" />
                  <AlertTitle>
                    Contexts are detected only when using a side panel extension
                  </AlertTitle>
                  <AlertDescription className="space-y-4">
                    <div>
                      With the <strong className="font-bold">Brrrt</strong> side panel active, items
                      labeled in relation to the current URL receive priority. This prioritization
                      is based on matching the URL&#39;s host, port, and pathname.
                    </div>
                  </AlertDescription>
                </Alert>
              )}
              {fields.map((field, index) => {
                return (
                  <div
                    key={field.id}
                    className="flex flex-col md:flex-row gap-1 p-2 bg-slate-100 rounded-md">
                    <FormField
                      control={form.control}
                      name={`context.${index}.host`}
                      render={({ field }) => (
                        <FormItem className="md:space-y-0">
                          <FormLabel className="md:hidden">Host</FormLabel>
                          <FormControl>
                            <Input placeholder="www.example.com" autoComplete="off" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`context.${index}.port`}
                      render={({ field }) => (
                        <FormItem className="md:space-y-0">
                          <FormLabel className="md:hidden">Port</FormLabel>
                          <FormControl>
                            <Input placeholder="3000" autoComplete="off" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`context.${index}.pathname`}
                      render={({ field }) => (
                        <FormItem className="md:space-y-0">
                          <FormLabel className="md:hidden">Pathname</FormLabel>
                          <FormControl>
                            <Input placeholder="/example/" autoComplete="off" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div>
                      <DeleteContextUrl
                        key={`delete-${field.id}`}
                        onConfirm={() => deleteContextUrl(index)}
                        url={form.getValues('context')[index]}
                        isEditMode={Boolean(label)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <LabelContextUrlSuggestion handleSuggestion={addCurrentContextUrl} />

            <Button type="button" onClick={addContextUrl}>
              Add context URL
            </Button>

            <DialogFooter>
              <DialogClose asChild>
                <Button type="button" variant="secondary">
                  Close
                </Button>
              </DialogClose>
              <Button type="submit" onClick={onSubmitClick} disabled={!isValid}>
                Save
              </Button>

              {label && <DeleteLabel uuid={label.uuid} onConfirm={onDelete} />}
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
