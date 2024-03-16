import { z, ZodObject, type ZodRawShape } from 'zod';

/**
 * @description Symbol for detecting when a new object is created and defaults should be used without triggering validations.
 */
export const DEFAULT = Symbol('Use default values from zod schema.');

export const zodObjectWithDefaults = <T extends ZodObject<ZodRawShape>>(base: T) => {
  return z.preprocess<T>((val) => {
    if (val === DEFAULT) {
      return base.parse({});
    }

    return val;
  }, base);
};
