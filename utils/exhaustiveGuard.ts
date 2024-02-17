export const exhaustiveGuard = (value: never): never => {
  throw new Error(`Missing handling for "${JSON.stringify(value)}"`);
};
