import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAtom } from 'jotai';
import { Plus } from 'lucide-react';
import { useRef } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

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
import { useToast } from '../ui/use-toast';
import { clipsAtom, createClipAtom } from './state';

const formSchema = z.object({
  label: z.string(),
  value: z
    .string({
      required_error: 'required',
    })
    .min(1, '☝🏻 missing something here?'),
});

type FormValues = z.infer<typeof formSchema>;

export const ClipDialog = () => {
  const [clips, setClips] = useAtom(clipsAtom);
  const { toast } = useToast();
  const isToastShown = useRef(false);
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      label: '',
      value: '',
    },
    mode: 'onTouched',
  });

  const {
    formState: { isValid },
    reset,
    setFocus,
  } = form;

  const onSubmit = (data: FormValues) => {
    setClips([...clips, createClipAtom(data)]);
    setFocus('label');
    reset();
    setTimeout(() => {
      // It seems like after reset a blur event occurs
      // and field is considered already touched which triggers immediate validation
      reset();
    });

    if (!isToastShown.current) {
      toast({
        title: 'Keep adding clips, slowpoke!',
        description: 'Press Esc or close dialog when done.',
      });
      isToastShown.current = true;
    }
  };

  const onOpenChange = (isOpen: boolean) => {
    if (isOpen) {
      isToastShown.current = false;
      reset();
    }
  };

  const prefillValue = async () => {
    const clipboardData = await navigator.clipboard.readText();
    form.setValue('value', clipboardData);
    form.trigger('label');
  };

  return (
    <Dialog onOpenChange={onOpenChange}>
      <div>
        <DialogTrigger asChild>
          <Button
            variant="outline"
            className="px-2 border-none outline-border outline-dashed"
            onClick={prefillValue}>
            <Plus />
          </Button>
        </DialogTrigger>
      </div>
      <DialogContent>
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
                    When you press clip, this is what will be pasted to your clipboard
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" disabled={!isValid}>
              Add clip
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
};
