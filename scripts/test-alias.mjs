// Lets `node --test` load the app's TypeScript directly: Node strips the types
// itself, but doesn't know that "@/lib/types" means src/lib/types.ts.
import { registerHooks } from "node:module";

const src = new URL("../src/", import.meta.url);

registerHooks({
  resolve(specifier, context, next) {
    return specifier.startsWith("@/")
      ? next(new URL(`${specifier.slice(2)}.ts`, src).href, context)
      : next(specifier, context);
  },
});
