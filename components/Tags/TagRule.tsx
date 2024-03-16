import { exhaustiveGuard } from '@/utils/exhaustiveGuard';
import { cx } from 'class-variance-authority';
import { useEffect } from 'react';
import type { FieldArrayWithId, UseFormReturn } from 'react-hook-form';

import { FormControl, FormField, FormItem, FormMessage } from '../ui/form';
import { Input } from '../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import type { TagFormSchema, TagMatchingRuleSchema } from './schema';

interface Props {
  field: FieldArrayWithId<TagFormSchema, 'rules', 'id'>;
  index: number;
  form: UseFormReturn<TagFormSchema>;
}

const urlComponentOptions: Record<TagMatchingRuleSchema['urlComponent'], string> = {
  url: 'URL',
  hostname: 'Hostname',
  port: 'Port',
  hash: 'Hash',
  pathname: 'Pathname',
};

const matcherOptions: Record<TagMatchingRuleSchema['matcher'], string> = {
  equals: 'is',
  begins: 'starts with',
  ends: 'ends with',
  contains: 'contains',
  regex: 'matches pattern',
  empty: 'is empty',
};

const toItems = (options: Record<string, string>) =>
  Object.entries(options).map(([value, label]) => ({
    value,
    label,
  }));

const urlComponentSelectItems = toItems(urlComponentOptions);
const matcherSelectItems = toItems(matcherOptions);

export const TagRule = (props: Props) => {
  const { field, form, index } = props;

  const { urlComponent, matcher } = form.watch('rules')[index];
  const isValueInputDisabled = matcher === 'empty';

  useEffect(() => {
    form.trigger(`rules.${index}.value`);
  }, [urlComponent, matcher, form, index]);

  const getPlaceholder = () => {
    if (matcher === 'regex') {
      return '/[a-z]/i';
    }
    switch (urlComponent) {
      case 'url':
        return 'https://www.example.com/';
      case 'hash':
        return '#some-hash';
      case 'hostname':
        return 'www.example.com';
      case 'pathname':
        return '/some/path';
      case 'port':
        return '8080';
      default:
        return exhaustiveGuard(urlComponent);
    }
  };

  return (
    <div key={field.id} className="flex flex-col  gap-1 p-2 bg-slate-100 rounded-md">
      <FormField
        control={form.control}
        name={`rules.${index}.urlComponent`}
        render={({ field }) => (
          <FormItem>
            <Select onValueChange={field.onChange} defaultValue={'url'}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue placeholder="URL Component" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {urlComponentSelectItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name={`rules.${index}.matcher`}
        render={({ field }) => (
          <FormItem>
            <Select onValueChange={field.onChange} defaultValue={'equals'}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue placeholder="Matcher" />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {matcherSelectItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={form.control}
        name={`rules.${index}.value`}
        render={({ field }) => (
          <FormItem className={cx(isValueInputDisabled && 'invisible')}>
            <FormControl>
              <Input
                placeholder={getPlaceholder()}
                autoComplete="off"
                {...field}
                disabled={isValueInputDisabled}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
};
