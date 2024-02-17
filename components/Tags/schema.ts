import parseRegex from 'regex-parser';
import { z } from 'zod';

const createInvariant = (ctx: z.RefinementCtx) => (condition: boolean, message: string) => {
  if (!condition) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: message,
      path: ['value'],
    });
  }

  return ctx;
};

export const TagMatchingRuleSchema = z
  .object({
    urlComponent: z.enum(['url', 'hash', 'hostname', 'pathname', 'port', 'port']).default('url'),
    matcher: z.enum(['equals', 'begins', 'ends', 'contains', 'regex', 'empty']).default('equals'),
    value: z.string().default(''),
  })
  .superRefine(({ matcher, value, urlComponent }, refinementContext) => {
    if (value === '') {
      return;
    }

    const invariant = createInvariant(refinementContext);

    if (matcher === 'regex') {
      let isValidRegex = false;

      try {
        parseRegex(value);
        isValidRegex = true;
      } catch (e) {}

      return invariant(isValidRegex, 'Invalid regular expression');
    }

    if (matcher === 'equals') {
      if (urlComponent === 'url') {
        const parsedUrl = z.string().url().safeParse(value);
        return invariant(parsedUrl.success, 'Invalid url');
      }

      const base = new URL('https://www.example.com');
      base[urlComponent] = value;

      const isValid = base[urlComponent] === value;

      switch (urlComponent) {
        case 'hash':
          return invariant(isValid, 'Hint: #some-hash');
        case 'hostname':
          return invariant(isValid, 'Hint: www.example.com');
        case 'pathname':
          return invariant(isValid, 'Hint: / or /some-pathname');
        case 'port':
          return invariant(isValid, 'Hint: 8080');
      }
    }
  });

export type TagMatchingRuleSchema = z.infer<typeof TagMatchingRuleSchema>;

export const TagFormSchema = z.object({
  title: z.string().default(''),
  rules: z.array(TagMatchingRuleSchema),
});

export type TagFormSchema = z.infer<typeof TagFormSchema>;
