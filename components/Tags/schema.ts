import { exhaustiveGuard } from '@/utils/exhaustiveGuard';
import { zodObjectWithDefaults } from '@/utils/zod';
import parseRegex from 'regex-parser';
import { z } from 'zod';

const urlComponentSchema = z
  .enum(['url', 'hash', 'hostname', 'pathname', 'port', 'port'])
  .default('url');

const base = z.object({
  urlComponent: urlComponentSchema,
  matcher: z.enum(['equals', 'begins', 'ends', 'contains', 'regex', 'empty']).default('begins'),
  value: z.string().default(''),
});

export const TagMatchingRuleSchema = zodObjectWithDefaults(base)
  .refine(
    ({ matcher, value }) => {
      if (matcher !== 'regex') {
        return true;
      }

      try {
        parseRegex(value || '');
        return true;
      } catch (e) {
        return false;
      }
    },
    { message: 'Invalid regular expression', path: ['value'] }
  )
  .refine(
    ({ matcher, value, urlComponent }) => {
      if (matcher !== 'equals') {
        return true;
      }
      if (urlComponent === 'url') {
        const parsedUrl = z.string().url().safeParse(value);
        if (!parsedUrl.success) {
          return false;
        }
      }

      const base = new URL('https://www.example.com');
      base[urlComponent] = value;

      const isValid = base[urlComponent] === value;
      return isValid;
    },
    ({ urlComponent }) => {
      const hint = getHint(urlComponent);

      return { message: `Hint: ${hint}`, path: ['value'] };
    }
  );

export type TagMatchingRuleSchema = z.infer<typeof TagMatchingRuleSchema>;

export const TagFormSchema = z.object({
  title: z.string().default(''),
  rules: z.array(TagMatchingRuleSchema),
});

export type TagFormSchema = z.infer<typeof TagFormSchema>;

function getHint(urlComponent: z.infer<typeof urlComponentSchema>) {
  switch (urlComponent) {
    case 'url':
      return 'https://www.example.com/';
    case 'hash':
      return '#some-hash';
    case 'hostname':
      return 'www.example.com';
    case 'pathname':
      return '/ or /some-pathname';
    case 'port':
      return '8080';
    default:
      return exhaustiveGuard(urlComponent);
  }
}
